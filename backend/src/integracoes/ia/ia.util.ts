import { setTimeout as esperar } from "node:timers/promises";

import { StatusUsoIa, TarefaIa } from "@fechadin/shared";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { CONSUMO_ZERO, type EntradaIa, ErroIa, type ProvedorIa, type RespostaIa } from "./ia";
import * as IaConfiguracaoUtil from "./ia-configuracao.util";
import * as IaDisjuntorUtil from "./ia-disjuntor.util";
import type { ContextoIa } from "./ia-uso.util";
import * as IaUsoUtil from "./ia-uso.util";
import { provedoresIa } from "./ia.fabrica";
import { type SaidaIa, TAREFAS_IA, type TarefaObjeto } from "./ia.tarefas";

/** Espera antes de cada repetição no mesmo modelo. */
const ESPERAS_MS = env.NODE_ENV === "test" ? [0, 0] : [1000, 4000];
const MAXIMO_CORRECOES_FORMATO = 1;

type Tentativa = {
    provedor: ProvedorIa;
    modelo: IaConfiguracaoUtil.ModeloIa;
    configuracao: IaConfiguracaoUtil.ConfiguracaoTarefa;
    /** Erro da saída anterior deste modelo, para ele corrigir. */
    erro_formato: string | null;
};

type Chamada<Saida> = (tentativa: Tentativa) => Promise<RespostaIa<Saida>>;

/**
 * Execução fora do fluxo das empresas, usada pelos evals: a configuração vem pronta, cada tentativa vai para
 * `aoRegistrar` em vez de `ia_usos` e o disjuntor não é consultado nem alimentado.
 */
export type ExecucaoAvulsa = {
    configuracao: IaConfiguracaoUtil.ConfiguracaoTarefa;
    aoRegistrar: (uso: IaUsoUtil.TentativaIa) => void;
};

const registrar = async (uso: IaUsoUtil.TentativaIa) => {
    logger.info(
        {
            tarefa: uso.tarefa,
            modelo: uso.modelo.modelo,
            status: uso.status,
            codigo_erro: uso.codigo_erro,
            ...uso.consumo,
            latencia_ms: uso.latencia_ms,
        },
        "ia chamada",
    );

    // Sem o registro o custo fica incompleto, mas a resposta que já chegou continua valendo.
    await IaUsoUtil.registrar(uso).catch((erro: Error) =>
        logger.error({ erro: erro.message }, "ia sem registro de uso"),
    );
};

/**
 * Tenta os modelos da tarefa em ordem e grava cada tentativa. Repete no mesmo modelo a falha temporária
 * (2 vezes) e a saída fora do formato (1 vez); um pedido malformado para na hora. Lança `ErroIa` no fim da cadeia.
 */
const percorrerModelos = async <Saida>(
    tarefa: TarefaIa,
    contexto: ContextoIa,
    chamar: Chamada<Saida>,
    avulsa?: ExecucaoAvulsa,
): Promise<Saida> => {
    const configuracao = avulsa?.configuracao ?? (await IaConfiguracaoUtil.buscar(tarefa));
    const gravar = avulsa ? async (uso: IaUsoUtil.TentativaIa) => avulsa.aoRegistrar(uso) : registrar;
    const estaPausado = (provedor: IaConfiguracaoUtil.ModeloIa["provedor"]) => {
        return avulsa ? Promise.resolve(false) : IaDisjuntorUtil.estaPausado(provedor);
    };
    let tentativa = 0;

    for (const [posicao, modelo] of configuracao.modelos.entries()) {
        const provedor = provedoresIa[modelo.provedor];
        let repeticoes = 0;
        let correcoes = 0;
        let erroFormato: string | null = null;

        while (provedor && !(await estaPausado(modelo.provedor))) {
            const inicio = Date.now();
            const uso = { ...contexto, tarefa, modelo, prompt_versao: configuracao.prompt_versao };

            tentativa += 1;

            try {
                const resposta = await chamar({ provedor, modelo, configuracao, erro_formato: erroFormato });

                await gravar({
                    ...uso,
                    tentativa,
                    status: posicao === 0 ? StatusUsoIa.SUCESSO : StatusUsoIa.SUCESSO_FALLBACK,
                    consumo: resposta.consumo,
                    latencia_ms: Date.now() - inicio,
                    requisicao_id: resposta.requisicao_id,
                    codigo_erro: null,
                });

                return resposta.saida;
            } catch (erro) {
                const falha = erro instanceof ErroIa ? erro : new ErroIa("indisponivel", { codigo: "desconhecido" });

                await gravar({
                    ...uso,
                    tentativa,
                    status: StatusUsoIa.ERRO,
                    consumo: falha.consumo ?? CONSUMO_ZERO,
                    latencia_ms: Date.now() - inicio,
                    requisicao_id: null,
                    codigo_erro: falha.codigo,
                });

                if (falha.tipo === "requisicao") {
                    logger.error({ tarefa, modelo: modelo.modelo, codigo: falha.codigo }, "ia recusou o pedido");

                    throw falha;
                }

                if (falha.tipo === "formato" && correcoes < MAXIMO_CORRECOES_FORMATO) {
                    correcoes += 1;
                    erroFormato = falha.detalhe;

                    continue;
                }

                if (falha.tipo === "temporario") {
                    if (!avulsa) {
                        await IaDisjuntorUtil.registrarFalha(modelo.provedor);
                    }

                    if (repeticoes < ESPERAS_MS.length) {
                        await esperar(ESPERAS_MS[repeticoes]);
                        repeticoes += 1;

                        continue;
                    }
                }

                break;
            }
        }
    }

    logger.error({ tarefa, tentativas: tentativa }, "ia sem resposta de nenhum modelo");

    throw new ErroIa("indisponivel", { codigo: "cadeia_esgotada" });
};

const acrescentarCorrecao = (entrada: EntradaIa, erroFormato: string | null): EntradaIa => {
    if (!erroFormato) {
        return entrada;
    }

    const aviso = `Sua resposta anterior saiu fora do formato pedido: ${erroFormato.slice(0, 1000)}\nResponda de novo no formato certo.`;

    return { ...entrada, texto: `${entrada.texto}\n\n${aviso}` };
};

/**
 * Único caminho para a IA, com `transcrever`. O log leva só a medição: nem a entrada nem a saída são registradas.
 * Com `avulsa`, roda a configuração recebida sem gravar nada (ver `ExecucaoAvulsa`).
 */
export const executar = async <Tarefa extends TarefaObjeto>(
    tarefa: Tarefa,
    entrada: EntradaIa,
    contexto: ContextoIa,
    avulsa?: ExecucaoAvulsa,
): Promise<SaidaIa<Tarefa>> => {
    const { esquema, raciocinio } = TAREFAS_IA[tarefa];

    const saida = await percorrerModelos(
        tarefa,
        contexto,
        ({ provedor, modelo, configuracao, erro_formato }) =>
            provedor.gerarObjeto({
                modelo: modelo.modelo,
                instrucoes: configuracao.instrucoes,
                entrada: acrescentarCorrecao(entrada, erro_formato),
                esquema,
                raciocinio,
                maximo_tokens: configuracao.maximo_tokens,
                tempo_limite_ms: configuracao.tempo_limite_ms,
            }),
        avulsa,
    );

    return saida as SaidaIa<Tarefa>;
};

/** Texto falado no áudio. `duracaoSegundos` entra no custo quando o provedor não informa a duração. */
export const transcrever = async (audio: Buffer, duracaoSegundos: number, contexto: ContextoIa): Promise<string> => {
    return percorrerModelos(TarefaIa.TRANSCRICAO, contexto, async ({ provedor, modelo, configuracao }) => {
        if (!provedor.transcrever) {
            throw new ErroIa("indisponivel", { codigo: "sem_transcricao" });
        }

        const resposta = await provedor.transcrever({
            modelo: modelo.modelo,
            instrucoes: configuracao.instrucoes,
            audio,
            tempo_limite_ms: configuracao.tempo_limite_ms,
        });
        const { consumo } = resposta;

        return { ...resposta, consumo: { ...consumo, segundos_audio: consumo.segundos_audio || duracaoSegundos } };
    });
};

export type EmbeddingsIa = { vetores: number[][]; modelo: string };

/** Um vetor por texto, com o modelo que os gerou. Lança `ErroIa` quando nenhum modelo da tarefa responde. */
export const gerarEmbeddings = async (
    textos: string[],
    dimensoes: number,
    contexto: ContextoIa,
): Promise<EmbeddingsIa> => {
    return percorrerModelos(TarefaIa.EMBEDDING, contexto, async ({ provedor, modelo, configuracao }) => {
        if (!provedor.gerarEmbeddings) {
            throw new ErroIa("indisponivel", { codigo: "sem_embedding" });
        }

        const resposta = await provedor.gerarEmbeddings({
            modelo: modelo.modelo,
            textos,
            dimensoes,
            tempo_limite_ms: configuracao.tempo_limite_ms,
        });

        return { ...resposta, saida: { vetores: resposta.saida, modelo: modelo.modelo } };
    });
};
