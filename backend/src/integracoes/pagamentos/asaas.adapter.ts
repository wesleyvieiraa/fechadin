import { timingSafeEqual } from "node:crypto";

import type { CicloAssinatura } from "@fechadin/shared";
import { StatusFatura } from "@fechadin/shared";
import { z } from "zod";

import { gerarHmac } from "../../utils/seguranca";
import { type CobrancaProvedor, ErroCartao, ErroPagamento, type ProvedorPagamento } from "./pagamentos";

const TEMPO_LIMITE_MS = 15_000;
/** A autorização do cartão passa pelo banco emissor e demora mais. */
const TEMPO_LIMITE_CARTAO_MS = 60_000;

/** Quem paga escolhe Pix, boleto ou cartão. */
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
const esquemaRegistro = z.object({ id: z.string().min(1) });
const esquemaEvento = z.object({ id: z.string().min(1), payment: esquemaCobranca });
const esquemaCartaoTokenizado = z.object({
    creditCardToken: z.string().min(1),
    creditCardNumber: z.string(),
    creditCardBrand: z.string().nullish(),
});
const esquemaPix = z.object({ encodedImage: z.string().min(1), payload: z.string().min(1) });
const esquemaErro = z.object({ errors: z.array(z.object({ code: z.string() })) });

const converterStatus = ({ status, deleted }: z.infer<typeof esquemaCobranca>): StatusFatura => {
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

const compararTokens = (recebido: string, esperado: string): boolean => {
    return timingSafeEqual(Buffer.from(gerarHmac(recebido)), Buffer.from(gerarHmac(esperado)));
};

export type ConfiguracaoAsaas = { url: string; chave: string; token_webhook: string };

/** O Asaas recusou o pedido (400), diferente de não responder. */
class RecusaAsaas extends ErroPagamento {}

const converterRecusaCartao = (erro: unknown): never => {
    throw erro instanceof RecusaAsaas ? new ErroCartao() : erro;
};

/** Só o status e os códigos de erro do Asaas saem daqui: o texto deles pode repetir dado pessoal. */
export const criarProvedorAsaas = ({ url, chave, token_webhook }: ConfiguracaoAsaas): ProvedorPagamento => {
    const enviar = async (metodo: string, caminho: string, dados?: object, tempoLimite = TEMPO_LIMITE_MS) => {
        const resposta = await fetch(new URL(`/v3${caminho}`, url), {
            method: metodo,
            headers: { access_token: chave, "content-type": "application/json", "user-agent": "fechadin" },
            body: dados && JSON.stringify(dados),
            signal: AbortSignal.timeout(tempoLimite),
        }).catch((erro: Error) => {
            throw new ErroPagamento(`Asaas sem resposta: ${erro.name}.`);
        });

        return resposta;
    };

    const chamar = async <Saida>(
        esquema: z.ZodType<Saida>,
        metodo: string,
        caminho: string,
        dados?: object,
        tempoLimite?: number,
    ): Promise<Saida> => {
        const resposta = await enviar(metodo, caminho, dados, tempoLimite);
        const corpo: unknown = await resposta.json().catch(() => null);

        if (!resposta.ok) {
            const codigos = esquemaErro.safeParse(corpo).data?.errors.map(({ code }) => code) ?? [];

            const motivo = `Asaas respondeu ${[resposta.status, ...codigos].join(" ")} em ${metodo}.`;

            throw resposta.status === 400 ? new RecusaAsaas(motivo) : new ErroPagamento(motivo);
        }

        const leitura = esquema.safeParse(corpo);

        if (!leitura.success) {
            throw new ErroPagamento(`Asaas respondeu ${metodo} num formato inesperado.`);
        }

        return leitura.data;
    };

    const remover = async (caminho: string) => {
        const resposta = await enviar("DELETE", caminho);

        if (!resposta.ok && resposta.status !== 404) {
            throw new ErroPagamento(`Asaas respondeu ${resposta.status} em DELETE.`);
        }
    };

    const listarCobrancas = async (assinaturaId: string) => {
        const { data } = await chamar(esquemaLista, "GET", `/subscriptions/${assinaturaId}/payments`);

        return data.map(converterCobranca);
    };

    const mudarFormaPagamento = (assinaturaId: string, forma: string) => {
        return chamar(esquemaRegistro, "PUT", `/subscriptions/${assinaturaId}`, {
            billingType: forma,
            updatePendingPayments: true,
        });
    };

    return {
        nome: "asaas",
        valor_minimo_centavos: 500,
        salvarCliente: async ({ id, referencia, nome, documento, endereco }) => {
            const cliente = await chamar(esquemaRegistro, id ? "PUT" : "POST", id ? `/customers/${id}` : "/customers", {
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
            const { id } = await chamar(esquemaRegistro, "POST", "/subscriptions", {
                customer: cliente_id,
                billingType: cartao_token ? FORMA_CARTAO : FORMA_PAGAMENTO,
                creditCardToken: cartao_token ?? undefined,
                value: valor_centavos / 100,
                cycle: CICLOS[ciclo],
                nextDueDate: primeiro_vencimento,
                description: descricao,
                externalReference: referencia,
            }).catch(cartao_token ? converterRecusaCartao : undefined);

            return { id, cobrancas: await listarCobrancas(id) };
        },
        atualizarAssinatura: async (assinaturaId, { descricao, valor_centavos }) => {
            await chamar(esquemaRegistro, "PUT", `/subscriptions/${assinaturaId}`, {
                value: valor_centavos / 100,
                description: descricao,
                updatePendingPayments: true,
            });

            const cobrancas = await listarCobrancas(assinaturaId);

            return cobrancas.filter(({ status }) => status === StatusFatura.PENDENTE);
        },
        tokenizarCartao: async ({ cliente_id, cartao, email, ip }) => {
            const [mes, ano] = cartao.validade.split("/");
            const salvo = await chamar(
                esquemaCartaoTokenizado,
                "POST",
                "/creditCard/tokenizeCreditCard",
                {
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
                TEMPO_LIMITE_CARTAO_MS,
            ).catch(converterRecusaCartao);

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
                await chamar(esquemaRegistro, "PUT", `/subscriptions/${assinaturaId}/creditCard`, {
                    creditCardToken: cartaoToken,
                }).catch(converterRecusaCartao);
            } catch (erro) {
                await mudarFormaPagamento(assinaturaId, FORMA_PAGAMENTO);

                throw erro;
            }
        },
        removerCartaoAssinatura: async (assinaturaId) => {
            await mudarFormaPagamento(assinaturaId, FORMA_PAGAMENTO);
        },
        cancelarAssinatura: (assinaturaId) => remover(`/subscriptions/${assinaturaId}`),
        criarCobranca: async ({ cliente_id, referencia, descricao, valor_centavos, vencimento }) => {
            const cobranca = await chamar(esquemaCobranca, "POST", "/payments", {
                customer: cliente_id,
                billingType: FORMA_PAGAMENTO,
                value: valor_centavos / 100,
                dueDate: vencimento,
                description: descricao,
                externalReference: referencia,
            });

            return converterCobranca(cobranca);
        },
        pagarComCartao: async (cobrancaId, cartaoToken) => {
            const paga = await chamar(
                esquemaCobranca,
                "POST",
                `/payments/${cobrancaId}/payWithCreditCard`,
                { creditCardToken: cartaoToken },
                TEMPO_LIMITE_CARTAO_MS,
            ).catch(async (erro: unknown) => {
                // A recusa é igual para cartão negado e cobrança já paga: só o estado dela diferencia.
                const atual =
                    erro instanceof RecusaAsaas && (await chamar(esquemaCobranca, "GET", `/payments/${cobrancaId}`));

                return atual && converterStatus(atual) === StatusFatura.PAGA ? atual : converterRecusaCartao(erro);
            });

            return converterCobranca(paga);
        },
        buscarPix: async (cobrancaId) => {
            const { payload, encodedImage } = await chamar(esquemaPix, "GET", `/payments/${cobrancaId}/pixQrCode`);

            return { codigo: payload, imagem: `data:image/png;base64,${encodedImage}` };
        },
        cancelarCobranca: (cobrancaId) => remover(`/payments/${cobrancaId}`),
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
