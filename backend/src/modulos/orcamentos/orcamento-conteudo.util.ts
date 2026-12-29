import {
    calcularEtapas,
    calcularParcelamento,
    calcularTotalItem,
    type ConteudoOrcamento,
    type DadosOrcamento,
    descreverCobranca,
    extrairDiaBrasilia,
    montarEndereco,
    formatarCentavos,
    MetodoPagamento,
    obterFimDoDiaBrasilia,
    ResponsavelTaxa,
    VALOR_MINIMO_COBRANCA_CENTAVOS,
} from "@fechadin/shared";

import type { empresas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { gerarHashSha256 } from "../../utils/seguranca";
import * as ClienteVinculoUtil from "../clientes/cliente-vinculo.util";

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

type Empresa = typeof empresas.$inferSelect;

/** Lança 422 quando o desconto passa do subtotal. */
export const calcularTotais = ({ itens, desconto_centavos }: Pick<DadosOrcamento, "itens" | "desconto_centavos">) => {
    const itensCalculados = itens.map((item) => ({
        ...item,
        desconto_centavos: item.desconto_centavos ?? 0,
        total_centavos: calcularTotalItem(item),
    }));
    const subtotal = itensCalculados.reduce((soma, item) => soma + item.total_centavos, 0);

    if (!Number.isSafeInteger(subtotal)) {
        throw new ErroApi(422, "O total do orçamento é grande demais.");
    }

    if (desconto_centavos > subtotal) {
        throw new ErroApi(422, "O desconto é maior que a soma dos itens.");
    }

    return {
        itens: itensCalculados,
        subtotal_centavos: subtotal,
        desconto_centavos,
        total_centavos: subtotal - desconto_centavos,
    };
};

/** Fim do último dia de validade, contando `dias` dias depois da emissão. */
export const calcularValidade = (emissao: Date, dias: number): Date => {
    return obterFimDoDiaBrasilia(extrairDiaBrasilia(new Date(emissao.getTime() + dias * MILISSEGUNDOS_POR_DIA)));
};

/** Texto e parcela saem das condições, para o que o cliente lê ser sempre o que o link cobra. */
const montarPagamento = (totalCentavos: number, dados: DadosOrcamento) => {
    const { cobranca, pagamento } = dados;

    if (!cobranca) {
        return { pagamento, parcelamento: calcularParcelamento(totalCentavos, dados), cobranca: null };
    }

    if (calcularEtapas(totalCentavos, cobranca.etapas).some((valor) => valor < VALOR_MINIMO_COBRANCA_CENTAVOS)) {
        const minimo = formatarCentavos(VALOR_MINIMO_COBRANCA_CENTAVOS);

        throw new ErroApi(422, `Cada etapa do pagamento precisa ter pelo menos ${minimo}. Confira as etapas.`);
    }

    const semJuros =
        cobranca.etapas.length === 1 &&
        cobranca.parcelas > 1 &&
        cobranca.metodos.includes(MetodoPagamento.CARTAO) &&
        cobranca.taxa_por === ResponsavelTaxa.EMPRESA;

    return {
        pagamento: descreverCobranca(cobranca),
        parcelamento: semJuros
            ? calcularParcelamento(totalCentavos, { parcelas: cobranca.parcelas, acrescimo_percentual: 0 })
            : null,
        cobranca,
    };
};

/**
 * Junta empresa, cliente, itens e totais no JSON da versão. Lança 422 quando uma etapa do pagamento fica abaixo do
 * mínimo que o provedor cobra.
 */
export const montar = (
    empresa: Empresa,
    dados: DadosOrcamento,
    { numero, versao, emissao }: { numero: number; versao: number; emissao: Date },
): ConteudoOrcamento => {
    const totais = calcularTotais(dados);

    return {
        numero,
        versao,
        emitido_em: emissao.toISOString(),
        valido_ate: calcularValidade(emissao, dados.validade_dias).toISOString(),
        empresa: {
            nome: empresa.nome,
            documento: empresa.documento,
            telefone: empresa.telefone,
            email: empresa.email,
            endereco: montarEndereco(empresa),
        },
        cliente: ClienteVinculoUtil.limparVazios(dados.cliente),
        ...totais,
        ...montarPagamento(totais.total_centavos, dados),
        observacoes: dados.observacoes || null,
    };
};

const ordenarChaves = (valor: unknown): unknown => {
    if (Array.isArray(valor)) {
        return valor.map(ordenarChaves);
    }

    if (valor === null || typeof valor !== "object") {
        return valor;
    }

    return Object.fromEntries(
        Object.entries(valor)
            .sort(([primeira], [segunda]) => (primeira < segunda ? -1 : 1))
            .map(([chave, conteudo]) => [chave, ordenarChaves(conteudo)]),
    );
};

/** O `jsonb` não guarda a ordem das chaves, então o hash é calculado sobre elas ordenadas. */
export const calcularHash = (conteudo: ConteudoOrcamento): string => {
    return gerarHashSha256(JSON.stringify(ordenarChaves(conteudo)));
};
