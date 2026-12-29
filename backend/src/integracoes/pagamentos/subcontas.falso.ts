import {
    extrairDiaBrasilia,
    MetodoPagamento,
    StatusContaPagamento,
    StatusFatura,
    StatusTransferencia,
} from "@fechadin/shared";
import { z } from "zod";

import { ErroPagamento } from "./pagamentos";
import { type AvisoSubconta, type CobrancaSubconta, ErroRecebimento, type ProvedorSubconta } from "./subcontas";

type CobrancaFalsa = CobrancaSubconta & {
    chave: string;
    metodo: MetodoPagamento;
    parcelas: number;
    total_centavos: number;
    comissao_percentual: number;
};

type ContaFalsa = { status: StatusContaPagamento; saldo_centavos: number };

/** O que foi "criado" neste processo, para os testes conferirem. */
export const contasFalsas = new Map<string, ContaFalsa>();
export const cobrancasSubcontaFalsas = new Map<string, CobrancaFalsa>();
export const transferenciasFalsas = new Map<string, { valor_centavos: number; status: StatusTransferencia }>();

/** Com `true`, toda chamada falha como se o provedor estivesse fora do ar. */
export const simulacaoSubcontas = { fora_do_ar: false };

/** Tarifas fixas para as contas dos testes. */
const TARIFAS = { pix: 1.99, boleto: 1.99, cartao: 0.49 };

/** Menor PNG válido: um ponto. */
const IMAGEM_PIX =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

let sequencia = 0;

const conferirNoAr = () => {
    if (simulacaoSubcontas.fora_do_ar) {
        throw new ErroPagamento("Provedor falso fora do ar.");
    }
};

const gerarId = (prefixo: string): string => {
    conferirNoAr();
    sequencia += 1;

    return `${prefixo}_${process.pid}_${sequencia}`;
};

/** Só a conta dona enxerga a cobrança. */
const buscarCobranca = (chave: string, cobrancaId: string): CobrancaFalsa => {
    conferirNoAr();

    const cobranca = cobrancasSubcontaFalsas.get(cobrancaId);

    if (!cobranca || cobranca.chave !== chave) {
        throw new ErroPagamento("Cobrança falsa não encontrada.");
    }

    return cobranca;
};

/** Muda o status como o provedor faria e devolve o corpo do aviso. */
export const simularAvisoCobranca = (cobrancaId: string, status: StatusFatura): AvisoSubconta => {
    const cobranca = cobrancasSubcontaFalsas.get(cobrancaId)!;
    const pagoEm = status === StatusFatura.PAGA ? extrairDiaBrasilia(new Date()) : null;

    cobrancasSubcontaFalsas.set(cobrancaId, { ...cobranca, status, pago_em: pagoEm });

    return {
        evento_id: gerarId("evt"),
        assunto: "cobranca",
        cobranca_id: cobrancaId,
        referencia: cobranca.referencia,
    };
};

export const provedorSubcontasFalso: ProvedorSubconta = {
    nome: "simulado",
    criarConta: async () => {
        const chave = gerarId("chave");

        contasFalsas.set(chave, { status: StatusContaPagamento.APROVADA, saldo_centavos: 0 });

        return { conta_id: gerarId("acc"), carteira_id: gerarId("wal"), chave };
    },
    consultarConta: async (chave) => {
        conferirNoAr();

        const status = contasFalsas.get(chave)?.status ?? StatusContaPagamento.APROVADA;

        return {
            status,
            pendencias:
                status === StatusContaPagamento.APROVADA
                    ? []
                    : [{ titulo: "Documento com foto", descricao: "", status: "pendente", url_envio: null }],
        };
    },
    prepararPix: async () => conferirNoAr(),
    consultarTarifas: async (_chave, metodos, parcelas) => {
        conferirNoAr();

        return metodos.flatMap((metodo) => {
            return Array.from({ length: metodo === MetodoPagamento.CARTAO ? parcelas : 1 }, (_, i) => ({
                metodo,
                parcelas: i + 1,
                percentual: metodo === MetodoPagamento.CARTAO ? (i === 0 ? 2.99 : 3.49) : 0,
                fixo_centavos: Math.round(TARIFAS[metodo] * 100),
            }));
        });
    },
    criarCliente: async () => gerarId("cus"),
    criarCobranca: async (chave, dados) => {
        const { referencia, metodo, parcelas, total_centavos, comissao_percentual, vencimento } = dados;
        const id = gerarId("pay");
        const cobranca: CobrancaFalsa = {
            id,
            chave,
            parcelamento_id: parcelas > 1 ? gerarId("ins") : null,
            referencia,
            status: StatusFatura.PENDENTE,
            vencimento,
            pago_em: null,
            url_pagamento: `http://localhost/pagar/${id}`,
            metodo,
            parcelas,
            total_centavos,
            comissao_percentual,
        };

        cobrancasSubcontaFalsas.set(id, cobranca);

        return cobranca;
    },
    consultarCobranca: async (chave, cobrancaId) => buscarCobranca(chave, cobrancaId),
    buscarPix: async (chave, cobrancaId) => ({
        codigo: `pix-copia-e-cola-${buscarCobranca(chave, cobrancaId).id}`,
        imagem: IMAGEM_PIX,
    }),
    cancelarCobranca: async (chave, { cobranca_id }) => {
        const cobranca = buscarCobranca(chave, cobranca_id);

        if (cobranca.status === StatusFatura.PAGA) {
            throw new ErroRecebimento("O pagamento anterior já está sendo processado. Aguarde alguns minutos.");
        }

        cobrancasSubcontaFalsas.set(cobranca_id, { ...cobranca, status: StatusFatura.CANCELADA });
    },
    consultarSaldo: async (chave) => {
        conferirNoAr();

        return contasFalsas.get(chave)?.saldo_centavos ?? 0;
    },
    transferir: async (chave, { valor_centavos }) => {
        const id = gerarId("tra");
        const conta = contasFalsas.get(chave);

        if (!conta || conta.saldo_centavos < valor_centavos) {
            throw new ErroRecebimento("A transferência não foi aceita. Confira a chave Pix e o saldo.");
        }

        contasFalsas.set(chave, { ...conta, saldo_centavos: conta.saldo_centavos - valor_centavos });
        transferenciasFalsas.set(id, { valor_centavos, status: StatusTransferencia.PENDENTE });

        return { id, status: StatusTransferencia.PENDENTE };
    },
    consultarTransferencia: async (_chave, transferenciaId) => {
        conferirNoAr();

        return { id: transferenciaId, status: transferenciasFalsas.get(transferenciaId)!.status };
    },
    webhook: {
        conferir: (cabecalhos, token) => cabecalhos["asaas-access-token"] === token,
        interpretar: (corpo) => {
            return (
                z.custom<AvisoSubconta>((valor) => Boolean((valor as AvisoSubconta | null)?.evento_id)).safeParse(corpo)
                    .data ?? null
            );
        },
    },
};
