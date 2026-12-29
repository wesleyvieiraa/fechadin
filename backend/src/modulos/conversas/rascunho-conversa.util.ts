import type { ConteudoOrcamento, RascunhoConversa } from "@fechadin/shared";

import type { OperacaoIa, SaidaIa } from "../../integracoes/ia/ia.tarefas";
import * as RascunhoUtil from "./rascunho.util";

export const MAXIMO_RASCUNHOS = 5;

const LIMITE_TITULO = 40;

const AVISO_LIMITE = `Monto até ${MAXIMO_RASCUNHOS} orçamentos por vez. Deixei os últimos de fora.`;

export type RascunhosConvertidos = { rascunhos: RascunhoConversa[]; avisos: string[] };

/** `alterados` traz as posições, em `rascunhos`, dos que as operações mudaram ou criaram. */
export type RascunhosEditados = RascunhosConvertidos & { alterados: number[] };

const limparTitulo = (titulo: string | null): string => (titulo ?? "").trim().slice(0, LIMITE_TITULO);

/** Corta a lista no máximo e acrescenta o aviso quando algum ficou de fora. */
export const limitar = (rascunhos: RascunhoConversa[], avisos: string[]): RascunhosConvertidos => ({
    rascunhos: rascunhos.slice(0, MAXIMO_RASCUNHOS),
    avisos: [...new Set(rascunhos.length > MAXIMO_RASCUNHOS ? [...avisos, AVISO_LIMITE] : avisos)],
});

/** Um rascunho para cada orçamento da extração; o que veio sem itens e sem cliente é ignorado. */
export const criar = (
    { tem_pedido, orcamentos }: Pick<SaidaIa<"extracao_orcamento">, "tem_pedido" | "orcamentos">,
    padroes: RascunhoUtil.PadroesEmpresa = {},
): RascunhosConvertidos => {
    const validos = tem_pedido ? orcamentos.filter(({ itens, cliente }) => itens.length > 0 || cliente.nome) : [];
    const convertidos = validos.map((dados) => ({ titulo: dados.titulo, ...RascunhoUtil.criar(dados, padroes) }));

    return {
        rascunhos: convertidos.map(({ titulo, rascunho }) => ({
            titulo: convertidos.length > 1 ? limparTitulo(titulo) : "",
            orcamento_id: null,
            rascunho,
        })),
        avisos: [...new Set(convertidos.flatMap(({ avisos }) => avisos))],
    };
};

/** Rascunho que altera um orçamento já gerado. */
export const criarDoConteudo = (
    orcamentoId: string,
    conteudo: ConteudoOrcamento,
    imagens: Parameters<typeof RascunhoUtil.criarDoConteudo>[1],
): RascunhoConversa => ({
    titulo: "",
    orcamento_id: orcamentoId,
    rascunho: RascunhoUtil.criarDoConteudo(conteudo, imagens),
});

/**
 * Aplica as operações. `gerados` são orçamentos sem rascunho aberto, numerados depois dos que estão em montagem:
 * só entram no resultado quando uma operação mexe neles. A cópia parte do orçamento como ele chegou aqui.
 */
export const editar = (
    emMontagem: RascunhoConversa[],
    gerados: RascunhoConversa[],
    operacoes: OperacaoIa[],
    recebePeloLink = false,
): RascunhosEditados => {
    const avisos: string[] = [];
    const recebidos = [...emMontagem, ...gerados];
    const lista = [...recebidos];
    const removidos = new Set<number>();
    const mudados = new Set<number>();
    const conteudos = new Map<number, RascunhoUtil.OperacaoConteudo[]>();

    const posicoes = new Map(recebidos.map((_, i) => [i + 1, i]));

    // As cópias vêm antes para que os números delas existam, em qualquer ordem que a IA tenha escrito.
    for (const operacao of operacoes) {
        if (operacao.tipo !== "copiar_orcamento") {
            continue;
        }

        const posicao = operacao.origem - 1;
        const origem = recebidos[posicao];

        if (!origem) {
            avisos.push(`Não achei o orçamento ${operacao.origem}.`);

            continue;
        }

        if (!posicoes.has(operacao.copia)) {
            posicoes.set(operacao.copia, lista.length);
        }

        mudados.add(lista.length);
        lista.push({ ...origem, titulo: limparTitulo(operacao.titulo_copia), orcamento_id: null });
        lista[posicao] = { ...lista[posicao]!, titulo: limparTitulo(operacao.titulo_origem) || origem.titulo };
    }

    for (const operacao of operacoes) {
        if (operacao.tipo === "copiar_orcamento") {
            continue;
        }

        const posicao = posicoes.get(operacao.orcamento);

        if (posicao === undefined) {
            avisos.push(`Não achei o orçamento ${operacao.orcamento}.`);
        } else if (operacao.tipo !== "remover_orcamento") {
            mudados.add(posicao);
            conteudos.set(posicao, [...(conteudos.get(posicao) ?? []), operacao]);
        } else if (posicao >= emMontagem.length && posicao < recebidos.length) {
            avisos.push("Esse orçamento já foi gerado e não dá para descartar por aqui.");
        } else {
            removidos.add(posicao);
        }
    }

    const editados = lista.map((atual, posicao) => {
        const { rascunho, avisos: novos } = RascunhoUtil.editar(
            atual.rascunho,
            conteudos.get(posicao) ?? [],
            recebePeloLink,
        );

        avisos.push(...novos);

        return { ...atual, rascunho, posicao };
    });
    const mantidos = editados.filter(({ posicao }) => {
        return !removidos.has(posicao) && (posicao < emMontagem.length || mudados.has(posicao));
    });
    const { rascunhos, avisos: avisosFinais } = limitar(
        mantidos.map(({ titulo, orcamento_id, rascunho }) => ({ titulo, orcamento_id, rascunho })),
        avisos,
    );

    return {
        rascunhos,
        avisos: avisosFinais,
        alterados: rascunhos.flatMap((_, i) => (mudados.has(mantidos[i]!.posicao) ? [i] : [])),
    };
};

/** Texto dos orçamentos para a IA, numerados a partir de 1: primeiro os em montagem, depois os já gerados. */
export const descreverParaIa = (emMontagem: RascunhoConversa[], gerados: RascunhoConversa[]): string => {
    const descrever = (situacao: string, deslocamento: number) => {
        return ({ titulo, rascunho }: RascunhoConversa, i: number) => {
            const cabecalho = JSON.stringify({ orcamento: deslocamento + i + 1, situacao, titulo: titulo || null });

            return `${cabecalho}\n${RascunhoUtil.descreverParaIa(rascunho)}`;
        };
    };

    return [
        ...emMontagem.map(descrever("em montagem", 0)),
        ...gerados.map(descrever("já gerado", emMontagem.length)),
    ].join("\n\n");
};
