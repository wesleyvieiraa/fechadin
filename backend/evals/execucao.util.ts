import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import {
    CAMPOS_VISIVEIS_PADRAO,
    COR_PADRAO_MARCA,
    DirecaoMensagem,
    FonteTemplate,
    FormatoPdf,
    LayoutTemplate,
    StatusMidia,
} from "@fechadin/shared";
import { asc, eq } from "drizzle-orm";
import sharp from "sharp";

import { db } from "../src/db/conexao";
import { iaModelos, iaPrompts, iaTarefas } from "../src/db/schema";
import type { ImagemIa } from "../src/integracoes/ia/ia";
import type { ModeloIa } from "../src/integracoes/ia/ia-configuracao.util";
import * as IaUsoUtil from "../src/integracoes/ia/ia-uso.util";
import { provedoresIa } from "../src/integracoes/ia/ia.fabrica";
import { PROMPTS_IA } from "../src/integracoes/ia/ia.prompts";
import type { SaidaIa } from "../src/integracoes/ia/ia.tarefas";
import * as IaUtil from "../src/integracoes/ia/ia.util";
import type * as CambioUtil from "../src/modulos/cambio/cambio.util";
import * as LeituraTabelaUtil from "../src/modulos/catalogo/leitura-tabela.util";
import * as PrecoRascunhoUtil from "../src/modulos/catalogo/preco-rascunho.util";
import * as CatalogoTextoUtil from "../src/modulos/conversas/catalogo-texto.util";
import * as EntradaIaUtil from "../src/modulos/conversas/entrada-ia.util";
import * as RascunhoConversaUtil from "../src/modulos/conversas/rascunho-conversa.util";
import * as ImagemUtil from "../src/modulos/midias/imagem.util";
import { type Caso, esquemaCaso, type TarefaAvaliada } from "./caso.schemas";
import * as ComparacaoUtil from "./comparacao.util";

const PASTA_CASOS = path.join(import.meta.dirname, "casos");

/** Os evals não pertencem a nenhuma empresa; nada é gravado com este id. */
const CONTEXTO_EVAL = { empresa_id: "eval" };

/** Aparência de quem nunca mudou o modelo. */
const MODELO_PADRAO: EntradaIaUtil.ModeloDescrito = {
    layout: LayoutTemplate.MODERNO,
    cor_principal: COR_PADRAO_MARCA,
    cor_secundaria: null,
    fonte: FonteTemplate.MODERNA,
    campos_visiveis: CAMPOS_VISIVEIS_PADRAO,
    formato_envio: FormatoPdf.CELULAR,
    tem_logo: false,
    cor_logo: null,
    cor_anterior: null,
};

export type Cambio = Awaited<ReturnType<typeof CambioUtil.buscarAtual>>;

export type PromptAvaliado = { rotulo: string; versao: number; texto: string };

/** Uma combinação de prompt e modelo, rodada sozinha, sem fallback. */
export type Variante = {
    tarefa: TarefaAvaliada;
    prompt: PromptAvaliado;
    modelo: ModeloIa;
    /** Versão ativa com o modelo primário: a referência da comparação. */
    atual: boolean;
    sem_chave: boolean;
    maximo_tokens: number;
    tempo_limite_ms: number;
};

export type ResultadoCaso = {
    caso_id: string;
    ramo: string;
    passou: boolean;
    /** Fração dos campos certos, de 0 a 1. */
    nota: number;
    verificacoes: ComparacaoUtil.Verificacao[];
    custo_usd: number;
    custo_brl: number | null;
    latencia_ms: number;
    tentativas: number;
    tokens_entrada: number;
    tokens_saida: number;
    tokens_cache: number;
    erro: string | null;
    saida: unknown;
};

/** Filtros da linha de comando; lista vazia significa o padrão. */
export type Filtros = { versoes: string[]; modelos: string[]; casos: string[] };

/** Mensagem do que não bate dentro do próprio caso; nada quando ele está certo. */
const conferirCaso = (caso: Caso): string | null | undefined => {
    if (caso.tarefa === "resposta_catalogo") {
        const fora = caso.esperado.itens.some(({ item }) => item > caso.oferta.length);

        return fora ? "esperado.itens cita um item que não está na oferta." : null;
    }

    if (caso.tarefa === "correspondencia_catalogo") {
        const fora = caso.itens.some(({ candidatos, esperado }) => esperado > candidatos.length);

        return fora ? "esperado cita um candidato que não existe." : null;
    }

    if (caso.tarefa === "importacao_catalogo") {
        const { colunas_preco, itens } = caso.esperado;
        const fora = itens.some(({ precos_centavos }) => precos_centavos.length !== colunas_preco.length);

        return fora ? "cada item precisa de um preço por coluna esperada." : null;
    }

    return caso.esperado.orcamentos.map(ComparacaoUtil.conferirTotaisDoCaso).find(Boolean);
};

const lerCaso = async (tarefa: TarefaAvaliada, arquivo: string): Promise<Caso> => {
    const caminho = path.join(PASTA_CASOS, tarefa, arquivo);
    const resultado = esquemaCaso.safeParse(JSON.parse(await readFile(caminho, "utf8")));

    if (!resultado.success) {
        const problemas = resultado.error.issues.map(({ path: campo, message }) => `${campo.join(".")}: ${message}`);

        throw new Error(`Caso inválido em ${tarefa}/${arquivo}:\n  ${problemas.join("\n  ")}`);
    }

    const caso = resultado.data;
    const inconsistencia = conferirCaso(caso);

    if (caso.tarefa !== tarefa || `${caso.id}.json` !== arquivo) {
        throw new Error(`Caso ${tarefa}/${arquivo}: a pasta precisa ser a tarefa e o arquivo, o id.`);
    }

    if (inconsistencia) {
        throw new Error(`Caso ${tarefa}/${arquivo}: ${inconsistencia}`);
    }

    return caso;
};

/** Casos da tarefa, validados; com `filtro`, só os ids ou ramos pedidos. */
export const carregarCasos = async (tarefa: TarefaAvaliada, filtro: string[]): Promise<Caso[]> => {
    const arquivos = (await readdir(path.join(PASTA_CASOS, tarefa))).filter((nome) => nome.endsWith(".json")).sort();
    const casos = await Promise.all(arquivos.map((arquivo) => lerCaso(tarefa, arquivo)));

    return filtro.length === 0 ? casos : casos.filter(({ id, ramo }) => filtro.includes(id) || filtro.includes(ramo));
};

/** Texto que a tarefa recebe, montado pelas mesmas funções da conversa. */
export const montarTexto = (caso: Caso): string => {
    if (caso.tarefa === "importacao_catalogo") {
        return caso.planilha ? LeituraTabelaUtil.descreverPlanilha(caso.planilha) : LeituraTabelaUtil.PEDIDO_FOTO;
    }

    if (caso.tarefa === "correspondencia_catalogo") {
        return PrecoRascunhoUtil.descreverItens(
            caso.itens,
            caso.itens.map(({ candidatos }) =>
                candidatos.map((candidato) => ({
                    ...candidato,
                    data: new Date(candidato.data),
                    catalogo_item_id: "eval",
                    numero: 1,
                    pontos: 0,
                })),
            ),
        );
    }

    const mensagens = caso.mensagens.map(({ texto, midias }) => ({
        texto,
        midias: midias.map((midia) => ({ ...midia, status: StatusMidia.PRONTA })),
    }));

    const anteriores = caso.historico.map(({ autor, texto }) => ({
        direcao: autor === "prestador" ? DirecaoMensagem.ENTRADA : DirecaoMensagem.SAIDA,
        documento: false,
        texto,
        midias: [],
    }));

    if (caso.tarefa === "resposta_catalogo") {
        const oferta = caso.oferta.map(({ preco_atual_centavos, ...item }) =>
            preco_atual_centavos === undefined
                ? { ...item, acao: "criar" as const }
                : { ...item, acao: "atualizar" as const, catalogo_item_id: "eval", preco_atual_centavos },
        );

        return `${CatalogoTextoUtil.descreverOferta(oferta)}${EntradaIaUtil.montarHistorico(anteriores)}${EntradaIaUtil.montarMensagens(mensagens)}`;
    }

    const nota = caso.catalogo_atendido ? CatalogoTextoUtil.NOTA_ATENDIDO : "";
    const modelo = EntradaIaUtil.montarModelo(
        { ...MODELO_PADRAO, ...caso.modelo_atual },
        caso.proposta_modelo && { dados: caso.proposta_modelo, nomes_cores: {} },
        caso.oferta_refazer,
    );

    if (caso.tarefa === "extracao_orcamento") {
        return `${modelo}${EntradaIaUtil.montarHistorico(anteriores)}${EntradaIaUtil.montarMensagens(mensagens)}${nota}`;
    }

    const { em_montagem, gerados } = ComparacaoUtil.montarAtuais(caso);

    const orcamentos = RascunhoConversaUtil.descreverParaIa(em_montagem, gerados);

    return `${modelo}${EntradaIaUtil.montarEdicao(orcamentos, anteriores, mensagens)}${nota}`;
};

/** Desenha a tabela do caso como uma foto, com as colunas alinhadas e a inclinação pedida. */
const montarImagens = async (caso: Caso): Promise<ImagemIa[]> => {
    if (caso.tarefa !== "importacao_catalogo" || !caso.foto) {
        return [];
    }

    const { nome, linhas, inclinacao } = caso.foto;
    const escapar = (texto: string) => texto.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    const textos = linhas.flatMap((linha, i) =>
        linha.map((celula, j) => {
            return `<text x="${j === 0 ? 60 : 420 + j * 190}" y="${170 + i * 52}" font-size="26">${escapar(celula)}</text>`;
        }),
    );
    const altura = 220 + linhas.length * 52;
    const desenho = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="${altura}" font-family="Arial"><rect width="100%" height="100%" fill="#f4f1ea"/><text x="60" y="90" font-size="38" font-weight="bold">${escapar(nome)}</text>${textos.join("")}</svg>`;
    const imagem = await sharp(Buffer.from(desenho)).rotate(inclinacao, { background: "#8a7f70" }).png().toBuffer();

    return [{ conteudo: await ImagemUtil.prepararLeitura(imagem), mime: "image/jpeg" }];
};

const escolherPrompts = async (tarefa: TarefaAvaliada, ativa: number, pedidas: string[]) => {
    const doBanco = await db
        .select({ versao: iaPrompts.versao, texto: iaPrompts.texto })
        .from(iaPrompts)
        .where(eq(iaPrompts.tarefa, tarefa))
        .orderBy(asc(iaPrompts.versao));
    const prompts: PromptAvaliado[] = doBanco.map(({ versao, texto }) => ({ rotulo: `v${versao}`, versao, texto }));
    const arquivo = PROMPTS_IA[tarefa];
    const publicado = doBanco.some(({ versao, texto }) => versao === arquivo.versao && texto === arquivo.texto);

    if (!publicado) {
        prompts.push({ rotulo: `v${arquivo.versao}-arquivo`, versao: arquivo.versao, texto: arquivo.texto });
    }

    if (pedidas.includes("todas")) {
        return prompts;
    }

    if (pedidas.length > 0) {
        const escolhidos = prompts.filter(
            ({ rotulo }) => pedidas.includes(rotulo) || pedidas.includes(rotulo.slice(1)),
        );

        if (escolhidos.length === 0) {
            throw new Error(
                `Nenhuma versão de ${tarefa} entre ${pedidas.join(", ")}. Existem: ${prompts.map(({ rotulo }) => rotulo).join(", ")}.`,
            );
        }

        return escolhidos;
    }

    return prompts.filter(({ rotulo }) => rotulo === `v${ativa}` || rotulo.endsWith("-arquivo"));
};

/**
 * Combinações a rodar. Sem filtro: a versão ativa no banco, mais a de `ia.prompts.ts` quando ela ainda não foi
 * publicada, com cada modelo ativo da cadeia da tarefa.
 */
export const montarVariantes = async (tarefa: TarefaAvaliada, filtros: Filtros): Promise<Variante[]> => {
    const [configuracao] = await db.select().from(iaTarefas).where(eq(iaTarefas.tarefa, tarefa));

    if (!configuracao) {
        throw new Error(`Tarefa de IA sem configuração: ${tarefa}. Rode o db:seed.`);
    }

    const cadastrados = await db.select().from(iaModelos);
    const cadeia = [
        configuracao.modelo_primario_id,
        configuracao.modelo_fallback_1_id,
        configuracao.modelo_fallback_2_id,
    ].filter((id) => id !== null);
    const modelos =
        filtros.modelos.length > 0
            ? cadastrados.filter(({ modelo }) => filtros.modelos.includes(modelo))
            : cadeia.flatMap((id) => cadastrados.filter((cadastrado) => cadastrado.id === id && cadastrado.ativo));
    const prompts = await escolherPrompts(tarefa, configuracao.prompt_versao, filtros.versoes);

    if (modelos.length === 0) {
        throw new Error(`Nenhum modelo cadastrado entre ${filtros.modelos.join(", ")}.`);
    }

    return prompts.flatMap((prompt) =>
        modelos.map(({ id, provedor, modelo, precos }) => ({
            tarefa,
            prompt,
            modelo: { provedor, modelo, precos },
            atual: prompt.rotulo === `v${configuracao.prompt_versao}` && id === configuracao.modelo_primario_id,
            sem_chave: !provedoresIa[provedor],
            maximo_tokens: configuracao.maximo_tokens,
            tempo_limite_ms: configuracao.tempo_limite_ms,
        })),
    );
};

const comparar = (caso: Caso, saida: unknown) => {
    switch (caso.tarefa) {
        case "extracao_orcamento":
            return ComparacaoUtil.compararExtracao(saida as SaidaIa<"extracao_orcamento">, caso);
        case "edicao_orcamento":
            return ComparacaoUtil.compararEdicao(saida as SaidaIa<"edicao_orcamento">, caso);
        case "resposta_catalogo":
            return ComparacaoUtil.compararResposta(saida as SaidaIa<"resposta_catalogo">, caso);
        case "importacao_catalogo":
            return ComparacaoUtil.compararImportacao(saida as SaidaIa<"importacao_catalogo">, caso);
        case "correspondencia_catalogo":
            return ComparacaoUtil.compararCorrespondencia(saida as SaidaIa<"correspondencia_catalogo">, caso);
    }
};

/** Roda um caso numa variante por `IaUtil.executar`, com o custo de todas as tentativas, inclusive as que falharam. */
export const executarCaso = async (caso: Caso, variante: Variante, cambio: Cambio): Promise<ResultadoCaso> => {
    const tentativas: IaUsoUtil.TentativaIa[] = [];
    const configuracao = {
        modelos: [variante.modelo],
        maximo_tokens: variante.maximo_tokens,
        tempo_limite_ms: variante.tempo_limite_ms,
        prompt_versao: variante.prompt.versao,
        instrucoes: variante.prompt.texto,
    };
    const inicio = Date.now();
    let saida: unknown = null;
    let erro: string | null = null;

    const imagens = await montarImagens(caso);

    try {
        saida = await IaUtil.executar(caso.tarefa, { texto: montarTexto(caso), imagens }, CONTEXTO_EVAL, {
            configuracao,
            aoRegistrar: (tentativa) => tentativas.push(tentativa),
        });
    } catch (falha) {
        erro = falha instanceof Error ? falha.message : String(falha);
    }

    const latenciaMs = Date.now() - inicio;
    const custoUsd = tentativas.reduce(
        (soma, { consumo }) => soma + IaUsoUtil.calcularCustoUsd(consumo, variante.modelo.precos),
        0,
    );
    const somar = (campo: "tokens_entrada" | "tokens_saida" | "tokens_cache") => {
        return tentativas.reduce((soma, { consumo }) => soma + consumo[campo], 0);
    };
    const verificacoes = erro ? [] : comparar(caso, saida);
    const certas = verificacoes.filter(({ ok }) => ok).length;

    return {
        caso_id: caso.id,
        ramo: caso.ramo,
        passou: !erro && certas === verificacoes.length,
        nota: verificacoes.length === 0 ? 0 : certas / verificacoes.length,
        verificacoes,
        custo_usd: custoUsd,
        custo_brl: IaUsoUtil.converterParaReais(custoUsd, cambio),
        latencia_ms: latenciaMs,
        tentativas: tentativas.length,
        tokens_entrada: somar("tokens_entrada"),
        tokens_saida: somar("tokens_saida"),
        tokens_cache: somar("tokens_cache"),
        erro,
        saida,
    };
};

/** Roda `tarefas` com no máximo `limite` ao mesmo tempo, mantendo a ordem dos resultados. */
export const executarEmParalelo = async <Resultado>(
    tarefas: (() => Promise<Resultado>)[],
    limite: number,
): Promise<Resultado[]> => {
    const resultados: Resultado[] = new Array(tarefas.length);
    let proxima = 0;

    const trabalhar = async () => {
        while (proxima < tarefas.length) {
            const posicao = proxima;

            proxima += 1;
            resultados[posicao] = await tarefas[posicao]!();
        }
    };

    await Promise.all(Array.from({ length: Math.min(limite, tarefas.length) }, trabalhar));

    return resultados;
};
