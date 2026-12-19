import { extrairDiaBrasilia, StatusFatura } from "@fechadin/shared";
import { z } from "zod";

import { type CobrancaProvedor, ErroPagamento, type ProvedorPagamento } from "./pagamentos";

type AssinaturaFalsa = { valor_centavos: number; ciclo: string; primeiro_vencimento: string; ativa: boolean };

/** O que foi "criado" neste processo, para os testes conferirem. */
export const assinaturasFalsas = new Map<string, AssinaturaFalsa>();
export const cobrancasFalsas = new Map<string, CobrancaProvedor>();

/** Com `true`, toda chamada falha como se o provedor estivesse fora do ar. */
export const simulacao = { fora_do_ar: false };

let sequencia = 0;

const gerarId = (prefixo: string): string => {
    if (simulacao.fora_do_ar) {
        throw new ErroPagamento("Provedor falso fora do ar.");
    }

    sequencia += 1;

    return `${prefixo}_${process.pid}_${sequencia}`;
};

const criarCobranca = (dados: Omit<CobrancaProvedor, "id" | "status" | "pago_em" | "url_pagamento">) => {
    const id = gerarId("pay");
    const cobranca: CobrancaProvedor = {
        ...dados,
        id,
        status: StatusFatura.PENDENTE,
        pago_em: null,
        url_pagamento: `http://localhost/pagar/${id}`,
    };

    cobrancasFalsas.set(id, cobranca);

    return cobranca;
};

const listarPendentes = (assinaturaId: string) => {
    return [...cobrancasFalsas.values()].filter(
        ({ assinatura_id, status }) => assinatura_id === assinaturaId && status === StatusFatura.PENDENTE,
    );
};

const atualizar = (cobrancaId: string, mudancas: Partial<CobrancaProvedor>) => {
    const atualizada = { ...cobrancasFalsas.get(cobrancaId)!, ...mudancas };

    cobrancasFalsas.set(cobrancaId, atualizada);

    return atualizada;
};

/** Muda o status como o provedor faria e devolve o corpo do aviso. */
export const simularEvento = (cobrancaId: string, status: StatusFatura, dia = extrairDiaBrasilia(new Date())) => ({
    evento_id: gerarId("evt"),
    cobranca: atualizar(cobrancaId, { status, pago_em: status === StatusFatura.PAGA ? dia : null }),
});

const esquemaEvento = z.object({ evento_id: z.string(), cobranca: z.custom<CobrancaProvedor>(Boolean) });

export const provedorPagamentoFalso: ProvedorPagamento = {
    nome: "simulado",
    valor_minimo_centavos: 500,
    salvarCliente: async ({ id }) => id ?? gerarId("cus"),
    criarAssinatura: async ({ referencia, valor_centavos, ciclo, primeiro_vencimento }) => {
        const id = gerarId("sub");

        assinaturasFalsas.set(id, { valor_centavos, ciclo, primeiro_vencimento, ativa: true });

        return {
            id,
            cobrancas: [
                criarCobranca({ assinatura_id: id, referencia, valor_centavos, vencimento: primeiro_vencimento }),
            ],
        };
    },
    atualizarAssinatura: async (assinaturaId, { valor_centavos }) => {
        assinaturasFalsas.set(assinaturaId, { ...assinaturasFalsas.get(assinaturaId)!, valor_centavos });

        return listarPendentes(assinaturaId).map(({ id }) => atualizar(id, { valor_centavos }));
    },
    cancelarAssinatura: async (assinaturaId) => {
        const assinatura = assinaturasFalsas.get(assinaturaId);

        if (assinatura) {
            assinaturasFalsas.set(assinaturaId, { ...assinatura, ativa: false });
            listarPendentes(assinaturaId).forEach(({ id }) => atualizar(id, { status: StatusFatura.CANCELADA }));
        }
    },
    criarCobranca: async ({ referencia, valor_centavos, vencimento }) => {
        return criarCobranca({ assinatura_id: null, referencia, valor_centavos, vencimento });
    },
    cancelarCobranca: async (cobrancaId) => {
        if (cobrancasFalsas.has(cobrancaId)) {
            atualizar(cobrancaId, { status: StatusFatura.CANCELADA });
        }
    },
    webhook: {
        conferir: (cabecalhos) => cabecalhos["x-token-teste"] === "token-de-teste",
        interpretar: (corpo) => esquemaEvento.safeParse(corpo).data ?? null,
    },
};
