import { timingSafeEqual } from "node:crypto";

import type { CicloAssinatura } from "@fechadin/shared";
import { OperacaoGateway, StatusFatura, VALOR_MINIMO_COBRANCA_CENTAVOS } from "@fechadin/shared";
import { z } from "zod";

import { gerarHmac } from "../../utils/seguranca";
import { criarClienteAsaas, esquemaRegistro, NOME_ASAAS, RecusaAsaas } from "./asaas.cliente";
import { type CobrancaProvedor, ErroCartao, type ProvedorPagamento } from "./pagamentos";
import type { RegistrarChamada } from "./registro-gateway.util";

/** A autorização do cartão passa pelo banco emissor e demora mais. */
const TEMPO_LIMITE_CARTAO_MS = 60_000;

/** Deixa a cobrança aberta ao Pix e ao cartão, sem fixar a forma. */
const FORMA_PAGAMENTO = "UNDEFINED";
const FORMA_CARTAO = "CREDIT_CARD";

const CICLOS: Record<CicloAssinatura, string> = { mensal: "MONTHLY", anual: "YEARLY" };

/** Os estados que faltam aqui ainda esperam o pagamento. */
const STATUS: Record<string, StatusFatura> = {
    RECEIVED: StatusFatura.PAGA,
    CONFIRMED: StatusFatura.PAGA,
    RECEIVED_IN_CASH: StatusFatura.PAGA,
    REFUNDED: StatusFatura.ESTORNADA,
    CHARGEBACK_REQUESTED: StatusFatura.ESTORNADA,
    CHARGEBACK_DISPUTE: StatusFatura.ESTORNADA,
    AWAITING_CHARGEBACK_REVERSAL: StatusFatura.ESTORNADA,
};

const diaOpcional = z.string().nullish();

const esquemaCobranca = z.object({
    id: z.string().min(1),
    subscription: z.string().nullish(),
    externalReference: z.string().nullish(),
    status: z.string(),
    value: z.number(),
    dueDate: z.iso.date(),
    confirmedDate: diaOpcional,
    clientPaymentDate: diaOpcional,
    paymentDate: diaOpcional,
    invoiceUrl: z.string(),
    deleted: z.boolean().default(false),
});

const esquemaLista = z.object({ data: z.array(esquemaCobranca) });
const esquemaEvento = z.object({ id: z.string().min(1), payment: esquemaCobranca });
const esquemaCartaoTokenizado = z.object({
    creditCardToken: z.string().min(1),
    creditCardNumber: z.string(),
    creditCardBrand: z.string().nullish(),
});
export const esquemaPix = z.object({ encodedImage: z.string().min(1), payload: z.string().min(1) });

export const converterStatus = ({
    status,
    deleted,
}: Pick<z.infer<typeof esquemaCobranca>, "status" | "deleted">): StatusFatura => {
    const convertido = STATUS[status] ?? StatusFatura.PENDENTE;

    return deleted && convertido === StatusFatura.PENDENTE ? StatusFatura.CANCELADA : convertido;
};

const converterCobranca = (cobranca: z.infer<typeof esquemaCobranca>): CobrancaProvedor => {
    const status = converterStatus(cobranca);
    const diaPagamento = cobranca.clientPaymentDate ?? cobranca.confirmedDate ?? cobranca.paymentDate;

    return {
        id: cobranca.id,
        assinatura_id: cobranca.subscription ?? null,
        referencia: cobranca.externalReference ?? null,
        status,
        valor_centavos: Math.round(cobranca.value * 100),
        vencimento: cobranca.dueDate,
        pago_em: status === StatusFatura.PAGA ? (diaPagamento ?? null) : null,
        url_pagamento: cobranca.invoiceUrl,
    };
};

export const compararTokens = (recebido: string, esperado: string): boolean => {
    return timingSafeEqual(Buffer.from(gerarHmac(recebido)), Buffer.from(gerarHmac(esperado)));
};

export type ConfiguracaoAsaas = { url: string; chave: string; token_webhook: string };

const converterRecusaCartao = (erro: unknown): never => {
    throw erro instanceof RecusaAsaas ? new ErroCartao() : erro;
};

export const criarProvedorAsaas = (
    { url, chave, token_webhook }: ConfiguracaoAsaas,
    registrar: RegistrarChamada,
): ProvedorPagamento => {
    const { chamar, remover } = criarClienteAsaas({ url, chave }, registrar);

    const listarCobrancas = async (assinaturaId: string) => {
        const { data } = await chamar(esquemaLista, {
            operacao: OperacaoGateway.LISTAR_COBRANCAS,
            metodo: "GET",
            caminho: `/subscriptions/${assinaturaId}/payments`,
        });

        return data.map(converterCobranca);
    };

    const mudarFormaPagamento = (assinaturaId: string, forma: string) => {
        return chamar(esquemaRegistro, {
            operacao: OperacaoGateway.MUDAR_FORMA_PAGAMENTO,
            metodo: "PUT",
            caminho: `/subscriptions/${assinaturaId}`,
            dados: { billingType: forma, updatePendingPayments: true },
        });
    };

    return {
        nome: NOME_ASAAS,
        valor_minimo_centavos: VALOR_MINIMO_COBRANCA_CENTAVOS,
        salvarCliente: async ({ id, referencia, nome, documento, endereco }) => {
            const cliente = await chamar(esquemaRegistro, {
                operacao: OperacaoGateway.SALVAR_CLIENTE,
                metodo: id ? "PUT" : "POST",
                caminho: id ? `/customers/${id}` : "/customers",
                dados: {
                    name: nome,
                    cpfCnpj: documento,
                    // A cidade e o estado o Asaas tira do CEP.
                    postalCode: endereco.cep,
                    address: endereco.logradouro,
                    addressNumber: endereco.numero,
                    complement: endereco.complemento,
                    province: endereco.bairro,
                    externalReference: referencia,
                    notificationDisabled: true,
                },
            });

            return cliente.id;
        },
        criarAssinatura: async ({
            cliente_id,
            referencia,
            descricao,
            valor_centavos,
            ciclo,
            primeiro_vencimento,
            cartao_token,
        }) => {
            const { id } = await chamar(esquemaRegistro, {
                operacao: OperacaoGateway.CRIAR_ASSINATURA,
                metodo: "POST",
                caminho: "/subscriptions",
                dados: {
                    customer: cliente_id,
                    billingType: cartao_token ? FORMA_CARTAO : FORMA_PAGAMENTO,
                    creditCardToken: cartao_token ?? undefined,
                    value: valor_centavos / 100,
                    cycle: CICLOS[ciclo],
                    nextDueDate: primeiro_vencimento,
                    description: descricao,
                    externalReference: referencia,
                },
            }).catch(cartao_token ? converterRecusaCartao : undefined);

            return { id, cobrancas: await listarCobrancas(id) };
        },
        atualizarAssinatura: async (assinaturaId, { descricao, valor_centavos }) => {
            await chamar(esquemaRegistro, {
                operacao: OperacaoGateway.ATUALIZAR_ASSINATURA,
                metodo: "PUT",
                caminho: `/subscriptions/${assinaturaId}`,
                dados: {
                    value: valor_centavos / 100,
                    description: descricao,
                    updatePendingPayments: true,
                },
            });

            const cobrancas = await listarCobrancas(assinaturaId);

            return cobrancas.filter(({ status }) => status === StatusFatura.PENDENTE);
        },
        tokenizarCartao: async ({ cliente_id, cartao, email, ip }) => {
            const [mes, ano] = cartao.validade.split("/");
            const salvo = await chamar(esquemaCartaoTokenizado, {
                operacao: OperacaoGateway.TOKENIZAR_CARTAO,
                metodo: "POST",
                caminho: "/creditCard/tokenizeCreditCard",
                tempo_limite: TEMPO_LIMITE_CARTAO_MS,
                dados: {
                    customer: cliente_id,
                    creditCard: {
                        holderName: cartao.nome,
                        number: cartao.numero,
                        expiryMonth: mes,
                        expiryYear: `20${ano}`,
                        ccv: cartao.codigo_seguranca,
                    },
                    creditCardHolderInfo: {
                        name: cartao.nome,
                        email,
                        cpfCnpj: cartao.documento,
                        postalCode: cartao.cep,
                        addressNumber: cartao.numero_endereco,
                        phone: cartao.telefone,
                    },
                    remoteIp: ip,
                },
            }).catch(converterRecusaCartao);

            return {
                token: salvo.creditCardToken,
                bandeira: salvo.creditCardBrand ?? "",
                final: salvo.creditCardNumber.slice(-4),
            };
        },
        // O Asaas só aceita o cartão em assinatura que já é do tipo cartão.
        definirCartaoAssinatura: async (assinaturaId, cartaoToken) => {
            await mudarFormaPagamento(assinaturaId, FORMA_CARTAO);

            try {
                await chamar(esquemaRegistro, {
                    operacao: OperacaoGateway.DEFINIR_CARTAO,
                    metodo: "PUT",
                    caminho: `/subscriptions/${assinaturaId}/creditCard`,
                    dados: {
                        creditCardToken: cartaoToken,
                    },
                }).catch(converterRecusaCartao);
            } catch (erro) {
                await mudarFormaPagamento(assinaturaId, FORMA_PAGAMENTO);

                throw erro;
            }
        },
        removerCartaoAssinatura: async (assinaturaId) => {
            await mudarFormaPagamento(assinaturaId, FORMA_PAGAMENTO);
        },
        cancelarAssinatura: (assinaturaId) =>
            remover({ operacao: OperacaoGateway.CANCELAR_ASSINATURA, caminho: `/subscriptions/${assinaturaId}` }),
        criarCobranca: async ({ cliente_id, referencia, descricao, valor_centavos, vencimento }) => {
            const cobranca = await chamar(esquemaCobranca, {
                operacao: OperacaoGateway.CRIAR_COBRANCA,
                metodo: "POST",
                caminho: "/payments",
                dados: {
                    customer: cliente_id,
                    billingType: FORMA_PAGAMENTO,
                    value: valor_centavos / 100,
                    dueDate: vencimento,
                    description: descricao,
                    externalReference: referencia,
                },
            });

            return converterCobranca(cobranca);
        },
        pagarComCartao: async (cobrancaId, cartaoToken) => {
            const paga = await chamar(esquemaCobranca, {
                operacao: OperacaoGateway.PAGAR_COM_CARTAO,
                metodo: "POST",
                caminho: `/payments/${cobrancaId}/payWithCreditCard`,
                dados: { creditCardToken: cartaoToken },
                cobranca_id: cobrancaId,
                tempo_limite: TEMPO_LIMITE_CARTAO_MS,
            }).catch(async (erro: unknown) => {
                // A recusa é igual para cartão negado e cobrança já paga: só o estado dela diferencia.
                const atual =
                    erro instanceof RecusaAsaas &&
                    (await chamar(esquemaCobranca, {
                        operacao: OperacaoGateway.CONSULTAR_COBRANCA,
                        metodo: "GET",
                        caminho: `/payments/${cobrancaId}`,
                        cobranca_id: cobrancaId,
                    }));

                return atual && converterStatus(atual) === StatusFatura.PAGA ? atual : converterRecusaCartao(erro);
            });

            return converterCobranca(paga);
        },
        buscarPix: async (cobrancaId) => {
            const { payload, encodedImage } = await chamar(esquemaPix, {
                operacao: OperacaoGateway.GERAR_PIX,
                metodo: "GET",
                caminho: `/payments/${cobrancaId}/pixQrCode`,
                cobranca_id: cobrancaId,
            });

            return { codigo: payload, imagem: `data:image/png;base64,${encodedImage}` };
        },
        cancelarCobranca: (cobrancaId) =>
            remover({
                operacao: OperacaoGateway.CANCELAR_COBRANCA,
                caminho: `/payments/${cobrancaId}`,
                cobranca_id: cobrancaId,
            }),
        webhook: {
            conferir: (cabecalhos) => {
                const token = cabecalhos["asaas-access-token"];

                return typeof token === "string" && compararTokens(token, token_webhook);
            },
            interpretar: (corpo) => {
                const { data } = esquemaEvento.safeParse(corpo);

                return data ? { evento_id: data.id, cobranca: converterCobranca(data.payment) } : null;
            },
        },
    };
};
