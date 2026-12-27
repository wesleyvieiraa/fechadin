import { type EnderecoCobranca, extrairDiaBrasilia, StatusFatura } from "@fechadin/shared";
import { z } from "zod";

import { type CobrancaProvedor, ErroCartao, ErroPagamento, type ProvedorPagamento } from "./pagamentos";

type AssinaturaFalsa = {
    valor_centavos: number;
    ciclo: string;
    primeiro_vencimento: string;
    ativa: boolean;
    cartao_token: string | null;
};

/** O que foi "criado" neste processo, para os testes conferirem. */
export const assinaturasFalsas = new Map<string, AssinaturaFalsa>();
export const cobrancasFalsas = new Map<string, CobrancaProvedor>();

/** Com `true`, toda chamada falha como se o provedor estivesse fora do ar. */
export const simulacao = { fora_do_ar: false };

/** Cartão de teste que o Asaas publica como recusado. */
export const CARTAO_RECUSADO = "5184019740373151";

/** Menor PNG válido: um ponto. */
const IMAGEM_PIX =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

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

/** Endereço de cobrança por cliente. */
export const enderecosFalsos = new Map<string, EnderecoCobranca>();

const esquemaEvento = z.object({ evento_id: z.string(), cobranca: z.custom<CobrancaProvedor>(Boolean) });

export const provedorPagamentoFalso: ProvedorPagamento = {
    nome: "simulado",
    valor_minimo_centavos: 500,
    salvarCliente: async ({ id, endereco }) => {
        const clienteId = id ?? gerarId("cus");

        enderecosFalsos.set(clienteId, endereco);

        return clienteId;
    },
    criarAssinatura: async ({ referencia, valor_centavos, ciclo, primeiro_vencimento, cartao_token }) => {
        const id = gerarId("sub");

        assinaturasFalsas.set(id, { valor_centavos, ciclo, primeiro_vencimento, ativa: true, cartao_token });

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
    tokenizarCartao: async ({ cartao }) => {
        if (cartao.numero === CARTAO_RECUSADO) {
            throw new ErroCartao();
        }

        return { token: gerarId("tok"), bandeira: "VISA", final: cartao.numero.slice(-4) };
    },
    definirCartaoAssinatura: async (assinaturaId, cartaoToken) => {
        assinaturasFalsas.set(assinaturaId, { ...assinaturasFalsas.get(assinaturaId)!, cartao_token: cartaoToken });
    },
    removerCartaoAssinatura: async (assinaturaId) => {
        assinaturasFalsas.set(assinaturaId, { ...assinaturasFalsas.get(assinaturaId)!, cartao_token: null });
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
    pagarComCartao: async (cobrancaId) => {
        gerarId("aut");

        return atualizar(cobrancaId, { status: StatusFatura.PAGA, pago_em: extrairDiaBrasilia(new Date()) });
    },
    buscarPix: async (cobrancaId) => {
        gerarId("pix");

        return { codigo: `pix-copia-e-cola-${cobrancaId}`, imagem: IMAGEM_PIX };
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
