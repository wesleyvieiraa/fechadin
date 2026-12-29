import { setTimeout } from "node:timers/promises";

import type { TipoChavePix, TipoEmpresaConta } from "@fechadin/shared";
import {
    MetodoPagamento,
    OperacaoGateway,
    type PendenciaConta,
    StatusContaPagamento,
    StatusFatura,
    StatusTransferencia,
} from "@fechadin/shared";
import { z } from "zod";

import { compararTokens, converterStatus, esquemaPix } from "./asaas.adapter";
import {
    type Chamada,
    criarClienteAsaas,
    esquemaRegistro,
    NOME_ASAAS,
    RecusaAsaas,
    SemPermissaoAsaas,
} from "./asaas.cliente";
import type { RegistrarChamada } from "./registro-gateway.util";
import { type CobrancaSubconta, ErroRecebimento, type ProvedorSubconta, type TarifaPagamento } from "./subcontas";

/** Só no ambiente de testes do Asaas a conta pode ser aprovada por chamada. */
const URL_SANDBOX = /sandbox/;

const TENTATIVAS_APROVACAO = 3;
const ESPERA_APROVACAO_MS = 1_000;

const VALOR_SIMULACAO = 1_000;

/** O provedor cria uma cobrança por parcela na mesma chamada. */
const TEMPO_LIMITE_PARCELADO_MS = 45_000;

const FORMAS: Record<MetodoPagamento, string> = { pix: "PIX", boleto: "BOLETO", cartao: "CREDIT_CARD" };

const TIPOS_EMPRESA: Record<TipoEmpresaConta, string> = {
    mei: "MEI",
    limitada: "LIMITED",
    individual: "INDIVIDUAL",
    associacao: "ASSOCIATION",
};

const TIPOS_CHAVE: Record<TipoChavePix, string> = {
    cpf: "CPF",
    cnpj: "CNPJ",
    email: "EMAIL",
    telefone: "PHONE",
    aleatoria: "EVP",
};

const STATUS_CONTA: Record<string, StatusContaPagamento> = {
    APPROVED: StatusContaPagamento.APROVADA,
    REJECTED: StatusContaPagamento.RECUSADA,
    AWAITING_APPROVAL: StatusContaPagamento.EM_ANALISE,
};

const STATUS_DOCUMENTO: Record<string, PendenciaConta["status"]> = {
    REJECTED: "recusada",
    PENDING: "em_analise",
};

const DOCUMENTOS_RESOLVIDOS = ["APPROVED", "IGNORED"];

/** Os estados que faltam aqui ainda estão em andamento. */
const STATUS_TRANSFERENCIA: Record<string, StatusTransferencia> = {
    DONE: StatusTransferencia.CONCLUIDA,
    FAILED: StatusTransferencia.FALHOU,
    CANCELLED: StatusTransferencia.FALHOU,
};

const EVENTOS = [
    "PAYMENT_CONFIRMED",
    "PAYMENT_RECEIVED",
    "PAYMENT_REFUNDED",
    "PAYMENT_CHARGEBACK_REQUESTED",
    "PAYMENT_CHARGEBACK_DISPUTE",
    "TRANSFER_DONE",
    "TRANSFER_FAILED",
    "TRANSFER_CANCELLED",
    "ACCOUNT_STATUS_GENERAL_APPROVAL_APPROVED",
    "ACCOUNT_STATUS_GENERAL_APPROVAL_AWAITING_APPROVAL",
    "ACCOUNT_STATUS_GENERAL_APPROVAL_PENDING",
    "ACCOUNT_STATUS_GENERAL_APPROVAL_REJECTED",
    "ACCOUNT_STATUS_DOCUMENT_REJECTED",
];

/** Sem esta lista, a chave da subconta sai sem permissão para transferir. */
const PERMISSOES = [
    ...[
        "ACCOUNT_INFO",
        "CUSTOMER",
        "INSTALLMENT",
        "PAYMENT",
        "PIX_ADDRESS_KEY",
        "PIX_QR_CODE",
        "PIX_TRANSACTION",
        "TRANSFER",
    ].map((name) => ({ name, scope: "READ_WRITE" })),
    ...["ACCOUNT_DOCUMENT", "FINANCIAL_TRANSACTION"].map((name) => ({ name, scope: "READ" })),
];

const diaOpcional = z.string().nullish();

const esquemaConta = z.object({
    id: z.string().min(1),
    walletId: z.string().min(1),
    apiKey: z.string().min(1).nullish(),
    accessToken: z.object({ apiKey: z.string().min(1).nullish() }).nullish(),
});
const esquemaStatusConta = z.object({ general: z.string() });
const esquemaDocumentos = z.object({
    data: z.array(
        z.object({
            title: z.string().nullish(),
            description: z.string().nullish(),
            status: z.string(),
            onboardingUrl: z.string().nullish(),
        }),
    ),
});
const esquemaListaRegistros = z.object({ data: z.array(esquemaRegistro) });
const esquemaTaxa = z.object({
    netValue: z.number(),
    feePercentage: z.number().nullish(),
    operationFee: z.number().nullish(),
});
const esquemaSimulacao = z.object({
    creditCard: esquemaTaxa.nullish(),
    bankSlip: esquemaTaxa.nullish(),
    pix: esquemaTaxa.nullish(),
});
const esquemaCobranca = z.object({
    id: z.string().min(1),
    installment: z.string().nullish(),
    externalReference: z.string().nullish(),
    status: z.string(),
    dueDate: z.iso.date(),
    confirmedDate: diaOpcional,
    clientPaymentDate: diaOpcional,
    paymentDate: diaOpcional,
    invoiceUrl: z.string(),
    deleted: z.boolean().default(false),
});
const esquemaSaldo = z.object({ balance: z.number() });
const esquemaTransferencia = z.object({ id: z.string().min(1), status: z.string() });
const esquemaReferencia = z.object({ id: z.string().min(1), externalReference: z.string().nullish() });
const esquemaAviso = z.object({
    id: z.string().min(1),
    event: z.string(),
    payment: esquemaReferencia.nullish(),
    transfer: esquemaReferencia.nullish(),
});

const converterCobranca = (cobranca: z.infer<typeof esquemaCobranca>): CobrancaSubconta => {
    const status = converterStatus(cobranca);
    const diaPagamento = cobranca.clientPaymentDate ?? cobranca.confirmedDate ?? cobranca.paymentDate;

    return {
        id: cobranca.id,
        parcelamento_id: cobranca.installment ?? null,
        referencia: cobranca.externalReference ?? null,
        status,
        vencimento: cobranca.dueDate,
        pago_em: status === StatusFatura.PAGA ? (diaPagamento ?? null) : null,
        url_pagamento: cobranca.invoiceUrl,
    };
};

const converterTransferencia = ({ id, status }: z.infer<typeof esquemaTransferencia>) => ({
    id,
    status: STATUS_TRANSFERENCIA[status] ?? StatusTransferencia.PENDENTE,
});

const explicarRecusa = (mensagem: string) => {
    return (erro: unknown): never => {
        throw erro instanceof RecusaAsaas ? new ErroRecebimento(mensagem) : erro;
    };
};

/** `chave` é a da conta principal, usada só para abrir contas e descobrir a carteira que recebe a comissão. */
export const criarProvedorSubcontasAsaas = (
    { url, chave: chavePrincipal }: { url: string; chave: string },
    registrar: RegistrarChamada,
): ProvedorSubconta => {
    const usar = (chave: string) => criarClienteAsaas({ url, chave }, registrar);
    let carteiraPrincipal: string | null = null;

    const buscarCarteiraPrincipal = async (): Promise<string> => {
        if (!carteiraPrincipal) {
            const { data } = await usar(chavePrincipal).chamar(esquemaListaRegistros, {
                operacao: OperacaoGateway.CONSULTAR_CARTEIRA,
                metodo: "GET",
                caminho: "/wallets/",
            });

            carteiraPrincipal = data[0]?.id ?? null;
        }

        if (!carteiraPrincipal) {
            throw new ErroRecebimento("Não foi possível preparar a cobrança. Tente de novo em alguns minutos.");
        }

        return carteiraPrincipal;
    };

    const simular = async (chave: string, metodos: MetodoPagamento[], parcelas: number): Promise<TarifaPagamento[]> => {
        const { creditCard, bankSlip, pix } = await usar(chave).chamar(esquemaSimulacao, {
            operacao: OperacaoGateway.SIMULAR_TAXAS,
            metodo: "POST",
            caminho: "/payments/simulate",
            dados: {
                value: VALOR_SIMULACAO,
                installmentCount: parcelas,
                billingTypes: metodos.map((metodo) => FORMAS[metodo]),
            },
        });
        const taxas = { pix, boleto: bankSlip, cartao: creditCard };

        return metodos.flatMap((metodo) => {
            const taxa = taxas[metodo];

            if (!taxa) {
                return [];
            }

            const percentual = taxa.feePercentage ?? 0;
            const descontado = VALOR_SIMULACAO - taxa.netValue - (VALOR_SIMULACAO * percentual) / 100;

            return [
                {
                    metodo,
                    parcelas,
                    percentual,
                    fixo_centavos: Math.max(0, Math.round((taxa.operationFee ?? descontado) * 100)),
                },
            ];
        });
    };

    /** O sandbox falha de vez em quando logo depois da criação. Sem aprovar, a conta fica pendente. */
    const aprovarNoSandbox = async (chave: string) => {
        for (let i = 0; i < TENTATIVAS_APROVACAO; i++) {
            const aprovou = await usar(chave)
                .chamar(z.unknown(), {
                    operacao: OperacaoGateway.CRIAR_CONTA,
                    metodo: "POST",
                    caminho: "/sandbox/myAccount/approve",
                })
                .then(
                    () => true,
                    () => false,
                );

            if (aprovou) {
                return;
            }

            await setTimeout(ESPERA_APROVACAO_MS);
        }
    };

    const listarPendencias = async (chave: string): Promise<PendenciaConta[]> => {
        const { data } = await usar(chave).chamar(esquemaDocumentos, {
            operacao: OperacaoGateway.CONSULTAR_CONTA,
            metodo: "GET",
            caminho: "/myAccount/documents",
        });

        return data
            .filter(({ status }) => !DOCUMENTOS_RESOLVIDOS.includes(status))
            .map(({ title, description, status, onboardingUrl }) => ({
                titulo: title || "Documento",
                descricao: description ?? "",
                status: STATUS_DOCUMENTO[status] ?? "pendente",
                url_envio: onboardingUrl || null,
            }));
    };

    return {
        nome: NOME_ASAAS,
        criarConta: async ({ webhook, ...dados }) => {
            const conta = await usar(chavePrincipal)
                .chamar(esquemaConta, {
                    operacao: OperacaoGateway.CRIAR_CONTA,
                    metodo: "POST",
                    caminho: "/accounts",
                    dados: {
                        name: dados.nome,
                        email: dados.email,
                        cpfCnpj: dados.documento,
                        birthDate: dados.data_nascimento || undefined,
                        companyType: dados.tipo_empresa ? TIPOS_EMPRESA[dados.tipo_empresa] : undefined,
                        mobilePhone: dados.celular,
                        incomeValue: dados.renda_mensal_centavos / 100,
                        address: dados.logradouro,
                        addressNumber: dados.numero,
                        complement: dados.complemento || undefined,
                        province: dados.bairro,
                        postalCode: dados.cep,
                        accessTokenConfig: { name: "FechaDin", permissions: PERMISSOES },
                        webhooks: webhook
                            ? [
                                  {
                                      name: "FechaDin",
                                      url: webhook.url,
                                      email: webhook.email,
                                      enabled: true,
                                      interrupted: false,
                                      apiVersion: 3,
                                      authToken: webhook.token,
                                      sendType: "NON_SEQUENTIALLY",
                                      events: EVENTOS,
                                  },
                              ]
                            : undefined,
                    },
                })
                .catch((erro: unknown) => {
                    if (erro instanceof SemPermissaoAsaas) {
                        throw new ErroRecebimento(
                            "A abertura de contas está indisponível agora. Fale com a nossa Ajuda.",
                        );
                    }

                    return explicarRecusa(
                        "O Asaas não aceitou os dados. Confira o documento, o e-mail, o celular e o endereço. Se você já tem conta no Asaas com esses dados, fale com o nosso suporte.",
                    )(erro);
                });
            const chave = conta.accessToken?.apiKey ?? conta.apiKey;

            if (!chave) {
                throw new ErroRecebimento("A conta foi criada sem acesso. Fale com o nosso suporte.");
            }

            if (URL_SANDBOX.test(url)) {
                await aprovarNoSandbox(chave);
            }

            return { conta_id: conta.id, carteira_id: conta.walletId, chave };
        },
        consultarConta: async (chave) => {
            const { general } = await usar(chave).chamar(esquemaStatusConta, {
                operacao: OperacaoGateway.CONSULTAR_CONTA,
                metodo: "GET",
                caminho: "/myAccount/status",
            });
            const status = STATUS_CONTA[general] ?? StatusContaPagamento.PENDENTE;

            return {
                status,
                pendencias: status === StatusContaPagamento.APROVADA ? [] : await listarPendencias(chave),
            };
        },
        prepararPix: async (chave) => {
            const { chamar } = usar(chave);
            const { data } = await chamar(esquemaListaRegistros, {
                operacao: OperacaoGateway.CRIAR_CHAVE_PIX,
                metodo: "GET",
                caminho: "/pix/addressKeys?status=ACTIVE",
            });

            if (data.length === 0) {
                await chamar(esquemaRegistro, {
                    operacao: OperacaoGateway.CRIAR_CHAVE_PIX,
                    metodo: "POST",
                    caminho: "/pix/addressKeys",
                    dados: { type: "EVP" },
                });
            }
        },
        consultarTarifas: async (chave, metodos, parcelas) => {
            const maximo = metodos.includes(MetodoPagamento.CARTAO) ? parcelas : 1;
            const tarifas = await Promise.all(
                Array.from({ length: maximo }, (_, i) => {
                    return simular(chave, i === 0 ? metodos : [MetodoPagamento.CARTAO], i + 1);
                }),
            );

            return tarifas.flat();
        },
        criarCliente: async (chave, { nome, documento }) => {
            const { id } = await usar(chave)
                .chamar(esquemaRegistro, {
                    operacao: OperacaoGateway.SALVAR_CLIENTE,
                    metodo: "POST",
                    caminho: "/customers",
                    dados: { name: nome, cpfCnpj: documento, notificationDisabled: true },
                })
                .catch(explicarRecusa("Confira o CPF ou CNPJ de quem vai pagar."));

            return id;
        },
        criarCobranca: async (chave, dados) => {
            const { cliente_id, referencia, descricao, metodo, parcelas, total_centavos, vencimento } = dados;
            const total = total_centavos / 100;
            const cobranca = await usar(chave)
                .chamar(esquemaCobranca, {
                    operacao: OperacaoGateway.CRIAR_COBRANCA,
                    metodo: "POST",
                    caminho: "/payments",
                    dados: {
                        customer: cliente_id,
                        billingType: FORMAS[metodo],
                        ...(parcelas > 1 ? { installmentCount: parcelas, totalValue: total } : { value: total }),
                        dueDate: vencimento,
                        description: descricao,
                        externalReference: referencia,
                        split:
                            dados.comissao_percentual > 0
                                ? [
                                      {
                                          walletId: await buscarCarteiraPrincipal(),
                                          percentualValue: dados.comissao_percentual,
                                      },
                                  ]
                                : undefined,
                    },
                    tempo_limite: parcelas > 1 ? TEMPO_LIMITE_PARCELADO_MS : undefined,
                })
                .catch(explicarRecusa("Essa forma de pagamento não está disponível agora. Escolha outra."));

            return converterCobranca(cobranca);
        },
        consultarCobranca: async (chave, cobrancaId) => {
            const cobranca = await usar(chave).chamar(esquemaCobranca, {
                operacao: OperacaoGateway.CONSULTAR_COBRANCA,
                metodo: "GET",
                caminho: `/payments/${cobrancaId}`,
                cobranca_id: cobrancaId,
            });

            return converterCobranca(cobranca);
        },
        buscarPix: async (chave, cobrancaId) => {
            const { payload, encodedImage } = await usar(chave)
                .chamar(esquemaPix, {
                    operacao: OperacaoGateway.GERAR_PIX,
                    metodo: "GET",
                    caminho: `/payments/${cobrancaId}/pixQrCode`,
                    cobranca_id: cobrancaId,
                })
                .catch(explicarRecusa("O Pix não está disponível agora. Escolha outra forma de pagamento."));

            return { codigo: payload, imagem: `data:image/png;base64,${encodedImage}` };
        },
        cancelarCobranca: async (chave, { cobranca_id, parcelamento_id }) => {
            const chamada: Omit<Chamada, "metodo"> = {
                operacao: OperacaoGateway.CANCELAR_COBRANCA,
                caminho: parcelamento_id ? `/installments/${parcelamento_id}` : `/payments/${cobranca_id}`,
                cobranca_id,
            };

            await usar(chave)
                .remover(chamada)
                .catch(explicarRecusa("O pagamento anterior já está sendo processado. Aguarde alguns minutos."));
        },
        consultarSaldo: async (chave) => {
            const { balance } = await usar(chave).chamar(esquemaSaldo, {
                operacao: OperacaoGateway.CONSULTAR_SALDO,
                metodo: "GET",
                caminho: "/finance/balance",
            });

            return Math.round(balance * 100);
        },
        transferir: async (chave, { referencia, valor_centavos, tipo_chave, chave_pix }) => {
            const transferencia = await usar(chave)
                .chamar(esquemaTransferencia, {
                    operacao: OperacaoGateway.TRANSFERIR,
                    metodo: "POST",
                    caminho: "/transfers",
                    dados: {
                        value: valor_centavos / 100,
                        operationType: "PIX",
                        pixAddressKey: chave_pix,
                        pixAddressKeyType: TIPOS_CHAVE[tipo_chave],
                        externalReference: referencia,
                    },
                })
                .catch((erro: unknown) => {
                    if (erro instanceof SemPermissaoAsaas) {
                        throw new ErroRecebimento(
                            "As transferências ainda não estão liberadas. Fale com a nossa Ajuda.",
                        );
                    }

                    return explicarRecusa("A transferência não foi aceita. Confira a chave Pix e o saldo.")(erro);
                });

            return converterTransferencia(transferencia);
        },
        consultarTransferencia: async (chave, transferenciaId) => {
            const transferencia = await usar(chave).chamar(esquemaTransferencia, {
                operacao: OperacaoGateway.CONSULTAR_TRANSFERENCIA,
                metodo: "GET",
                caminho: `/transfers/${transferenciaId}`,
            });

            return converterTransferencia(transferencia);
        },
        webhook: {
            conferir: (cabecalhos, token) => {
                const recebido = cabecalhos["asaas-access-token"];

                return typeof recebido === "string" && compararTokens(recebido, token);
            },
            interpretar: (corpo) => {
                const { data } = esquemaAviso.safeParse(corpo);

                if (!data) {
                    return null;
                }

                const { id: eventoId, event, payment, transfer } = data;

                if (payment) {
                    const referencia = payment.externalReference ?? null;

                    return { evento_id: eventoId, assunto: "cobranca", cobranca_id: payment.id, referencia };
                }

                if (transfer) {
                    const referencia = transfer.externalReference ?? null;

                    return { evento_id: eventoId, assunto: "transferencia", transferencia_id: transfer.id, referencia };
                }

                return event.startsWith("ACCOUNT_STATUS") ? { evento_id: eventoId, assunto: "conta" } : null;
            },
        },
    };
};
