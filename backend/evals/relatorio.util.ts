import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ResultadoCaso, Variante } from "./execucao.util";

const PASTA_RESULTADOS = path.join(import.meta.dirname, "resultados");

export type ResultadoVariante = { variante: Variante; resultados: ResultadoCaso[] };

export type Resumo = {
    casos: number;
    aprovados: number;
    /** Fração dos casos aprovados, de 0 a 1. */
    acerto: number;
    /** Média da fração de campos certos, de 0 a 1. */
    nota_media: number;
    erros: number;
    custo_usd: number;
    /** `null` enquanto não há cotação sincronizada. */
    custo_brl: number | null;
    latencia_media_ms: number;
    latencia_p95_ms: number;
    /** Fração dos tokens de entrada lidos do cache, de 0 a 1. */
    cache: number;
};

const formatarNumero = (valor: number, casas: number) => {
    return valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
};

const formatarPercentual = (fracao: number) => `${formatarNumero(fracao * 100, 1)}%`;

/** Percentil pelo método do posto mais próximo. */
export const calcularPercentil = (valores: number[], percentil: number): number => {
    if (valores.length === 0) {
        return 0;
    }

    const ordenados = [...valores].sort((primeiro, segundo) => primeiro - segundo);

    return ordenados[Math.max(0, Math.ceil((percentil / 100) * ordenados.length) - 1)]!;
};

export const resumir = (resultados: ResultadoCaso[]): Resumo => {
    const somar = (valor: (resultado: ResultadoCaso) => number) => {
        return resultados.reduce((soma, resultado) => soma + valor(resultado), 0);
    };
    const casos = resultados.length || 1;
    const aprovados = resultados.filter(({ passou }) => passou).length;
    const entrada = somar(({ tokens_entrada, tokens_cache }) => tokens_entrada + tokens_cache);
    const semCotacao = resultados.some(({ custo_brl }) => custo_brl === null);

    return {
        casos: resultados.length,
        aprovados,
        acerto: aprovados / casos,
        nota_media: somar(({ nota }) => nota) / casos,
        erros: resultados.filter(({ erro }) => erro !== null).length,
        custo_usd: somar(({ custo_usd }) => custo_usd),
        custo_brl: semCotacao ? null : somar(({ custo_brl }) => custo_brl ?? 0),
        latencia_media_ms: somar(({ latencia_ms }) => latencia_ms) / casos,
        latencia_p95_ms: calcularPercentil(
            resultados.map(({ latencia_ms }) => latencia_ms),
            95,
        ),
        cache: entrada === 0 ? 0 : somar(({ tokens_cache }) => tokens_cache) / entrada,
    };
};

const montarTabela = (linhas: string[][]): string => {
    const larguras = linhas[0]!.map((_, coluna) => Math.max(...linhas.map((linha) => linha[coluna]!.length)));

    return linhas.map((linha) => linha.map((celula, coluna) => celula.padEnd(larguras[coluna]!)).join("  ")).join("\n");
};

const descreverVariacao = (resumo: Resumo, referencia: Resumo | null) => {
    if (!referencia) {
        return "-";
    }

    const pontos = (resumo.acerto - referencia.acerto) * 100;
    const custo = referencia.custo_usd === 0 ? 0 : (resumo.custo_usd / referencia.custo_usd - 1) * 100;
    const sinal = (valor: number) => (valor > 0 ? "+" : "");

    return `${sinal(pontos)}${formatarNumero(pontos, 1)} p.p. / custo ${sinal(custo)}${formatarNumero(custo, 0)}%`;
};

const listarFalhas = (resultados: ResultadoCaso[]): string[] => {
    return resultados
        .filter(({ passou }) => !passou)
        .flatMap(({ caso_id, ramo, erro, verificacoes }) => {
            const cabecalho = `    x ${caso_id} (${ramo})`;

            if (erro) {
                return [`${cabecalho}: erro - ${erro}`];
            }

            const erradas = verificacoes
                .filter(({ ok }) => !ok)
                .map(({ campo, esperado, obtido }) => `        ${campo}: esperado ${esperado} | obtido ${obtido}`);

            return [cabecalho, ...erradas];
        });
};

/** Tabela de cada tarefa, com a variação contra a versão atual, e os campos errados de cada caso reprovado. */
export const formatar = (execucoes: ResultadoVariante[]): string => {
    const tarefas = [...new Set(execucoes.map(({ variante }) => variante.tarefa))];

    return tarefas
        .map((tarefa) => {
            const daTarefa = execucoes.filter(({ variante }) => variante.tarefa === tarefa);
            const atual = daTarefa.find(({ variante }) => variante.atual && !variante.sem_chave);
            const referencia = atual ? resumir(atual.resultados) : null;
            const cabecalho = [
                "Prompt",
                "Modelo",
                "Acerto",
                "Campos",
                "Erros",
                "Custo US$",
                "Custo R$",
                "R$/caso",
                "Latência média",
                "p95",
                "Cache",
                "Contra a atual",
            ];
            const linhas = daTarefa.map(({ variante, resultados }) => {
                const rotulo = `${variante.prompt.rotulo}${variante.atual ? " *" : ""}`;

                if (variante.sem_chave) {
                    return [
                        rotulo,
                        variante.modelo.modelo,
                        "sem chave do provedor",
                        ...cabecalho.slice(3).map(() => ""),
                    ];
                }

                const resumo = resumir(resultados);
                const brl = resumo.custo_brl;

                return [
                    rotulo,
                    variante.modelo.modelo,
                    `${resumo.aprovados}/${resumo.casos} ${formatarPercentual(resumo.acerto)}`,
                    formatarPercentual(resumo.nota_media),
                    String(resumo.erros),
                    formatarNumero(resumo.custo_usd, 4),
                    brl === null ? "sem PTAX" : formatarNumero(brl, 4),
                    brl === null ? "-" : formatarNumero(brl / (resumo.casos || 1), 4),
                    `${formatarNumero(resumo.latencia_media_ms / 1000, 1)} s`,
                    `${formatarNumero(resumo.latencia_p95_ms / 1000, 1)} s`,
                    formatarPercentual(resumo.cache),
                    variante.atual ? "referência" : descreverVariacao(resumo, referencia),
                ];
            });
            const falhas = daTarefa.flatMap(({ variante, resultados }) => {
                const lista = listarFalhas(resultados);

                return lista.length === 0 ? [] : [`  ${variante.prompt.rotulo} + ${variante.modelo.modelo}`, ...lista];
            });

            return [
                `\n${tarefa}`,
                montarTabela([cabecalho, ...linhas]),
                "* versão ativa com o modelo primário",
                ...(falhas.length > 0 ? ["\nCasos reprovados:", ...falhas] : []),
            ].join("\n");
        })
        .join("\n");
};

/** Grava o resultado completo, com a saída de cada caso, e devolve o caminho do arquivo. */
export const gravar = async (execucoes: ResultadoVariante[], inicio: Date): Promise<string> => {
    const nome = `${inicio.toISOString().replace(/[:.]/g, "-")}.json`;
    const caminho = path.join(PASTA_RESULTADOS, nome);
    const conteudo = execucoes.map(({ variante, resultados }) => ({
        tarefa: variante.tarefa,
        prompt: variante.prompt.rotulo,
        prompt_versao: variante.prompt.versao,
        provedor: variante.modelo.provedor,
        modelo: variante.modelo.modelo,
        precos: variante.modelo.precos,
        atual: variante.atual,
        sem_chave: variante.sem_chave,
        resumo: variante.sem_chave ? null : resumir(resultados),
        resultados,
    }));

    await mkdir(PASTA_RESULTADOS, { recursive: true });
    await writeFile(caminho, JSON.stringify({ iniciado_em: inicio.toISOString(), execucoes: conteudo }, null, 2));

    return caminho;
};
