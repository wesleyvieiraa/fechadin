/** Jeitos de escrever a mesma unidade, já normalizados. */
const UNIDADES_IGUAIS: Record<string, string> = {
    und: "un",
    unid: "un",
    unidade: "un",
    unidades: "un",
    pc: "un",
    peca: "un",
    pecas: "un",
    "metro quadrado": "m2",
    "metros quadrados": "m2",
    mt: "m",
    metro: "m",
    metros: "m",
    ml: "m",
    hora: "h",
    horas: "h",
    hr: "h",
    dias: "dia",
    diaria: "dia",
    caixa: "cx",
    quilo: "kg",
};

/** Texto para comparar nomes: sem acento, maiúscula, pontuação nem espaço repetido; "m²" vira "m2". */
export const normalizarNome = (texto: string): string => {
    return texto
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
};

export const normalizarUnidade = (unidade: string): string => {
    const limpa = normalizarNome(unidade);

    return UNIDADES_IGUAIS[limpa] ?? limpa;
};

/** Sem unidade ou por peça: a quantidade é uma contagem, não uma medida. */
const ehContavel = (unidade: string): boolean => ["", "un"].includes(normalizarUnidade(unidade));

/** Diz se um preço por `unidade` serve para um item em `outra`. */
export const ehMesmaUnidade = (unidade: string, outra: string): boolean => {
    return normalizarUnidade(unidade) === normalizarUnidade(outra) || (ehContavel(unidade) && ehContavel(outra));
};

/** `falta_medida`: o preço é por medida e o item ainda não tem uma. */
export const compararUnidades = (doItem: string, doPreco: string): "serve" | "falta_medida" | "diferente" => {
    if (ehMesmaUnidade(doItem, doPreco)) {
        return "serve";
    }

    return doItem.trim() === "" ? "falta_medida" : "diferente";
};

/** Chave de comparação de um item: nome e unidade. */
export const montarChave = (nome: string, unidade: string): string => {
    return `${normalizarNome(nome)}|${ehContavel(unidade) ? "" : normalizarUnidade(unidade)}`;
};
