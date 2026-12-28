import { CONSUMO_ZERO, ErroIa, type ProvedorIa } from "./ia";

/** Respostas que o falso devolve, em ordem; um `Error` é lançado, e sem nenhuma ele falha como fora do ar. */
export const respostasIa: unknown[] = [];

/** Textos recebidos neste processo, para os testes conferirem o que sairia para fora. */
export const entradasIa: string[] = [];

/** Modelo de cada chamada, na ordem. */
export const modelosChamados: string[] = [];

/** Vetor de cada texto nos testes: os parecidos recebem vetores parecidos; `null` simula o provedor fora do ar. */
export const embeddingsFalsos: { gerar: ((texto: string) => number[]) | null } = { gerar: null };

/** Textos que pediram embedding, na ordem. */
export const textosIndexados: string[] = [];

const CONSUMO = { ...CONSUMO_ZERO, tokens_entrada: 1000, tokens_saida: 200, tokens_cache: 500 };

const obterResposta = (modelo: string): unknown => {
    modelosChamados.push(modelo);

    if (respostasIa.length === 0) {
        throw new ErroIa("temporario", { codigo: "503" });
    }

    const resposta = respostasIa.shift();

    if (resposta instanceof Error) {
        throw resposta;
    }

    return resposta;
};

export const limparIaFalsa = () => {
    respostasIa.length = 0;
    entradasIa.length = 0;
    modelosChamados.length = 0;
    textosIndexados.length = 0;
    embeddingsFalsos.gerar = null;
};

export const provedorIaFalso: ProvedorIa = {
    gerarObjeto: async ({ modelo, entrada, esquema }) => {
        entradasIa.push(entrada.texto);

        const resultado = esquema.safeParse(obterResposta(modelo));

        if (!resultado.success) {
            throw new ErroIa("formato", {
                codigo: "fora_do_schema",
                consumo: CONSUMO,
                detalhe: resultado.error.message,
            });
        }

        return { saida: resultado.data as never, consumo: CONSUMO, requisicao_id: "requisicao-de-teste" };
    },
    transcrever: async ({ modelo }) => ({
        saida: String(obterResposta(modelo)),
        consumo: { ...CONSUMO_ZERO, segundos_audio: 30 },
        requisicao_id: null,
    }),
    gerarEmbeddings: async ({ textos, dimensoes }) => {
        const { gerar } = embeddingsFalsos;

        if (!gerar) {
            throw new ErroIa("indisponivel", { codigo: "503" });
        }

        textosIndexados.push(...textos);

        return {
            saida: textos.map((texto) => {
                const vetor = gerar(texto);

                return Array.from({ length: dimensoes }, (_, i) => vetor[i] ?? 0);
            }),
            consumo: { ...CONSUMO_ZERO, tokens_entrada: 10 },
            requisicao_id: null,
        };
    },
};
