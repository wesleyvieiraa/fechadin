import type { Job } from "bullmq";
import { eq } from "drizzle-orm";

import { logger } from "../../config/logger";
import { db } from "../../db/conexao";
import { conversas } from "../../db/schema";
import { filaEntrada, filaIa } from "../../filas/filas";
import { enfileirarContinuarCadastro } from "../cadastro/cadastro-whatsapp.jobs";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as MidiasJobs from "../midias/midias.jobs";
import * as OrcamentosJobs from "../orcamentos/orcamentos.jobs";
import * as ConfiguracaoConversaUtil from "./configuracao-conversa.util";
import * as ConversaTextoUtil from "./conversa-texto.util";
import * as ConversaUtil from "./conversa.util";
import * as MensagemUtil from "./mensagem.util";
import * as MensagensJobs from "./mensagens.jobs";
import * as MontagemUtil from "./montagem.util";
import type { Recebida } from "./recebimento.util";

export const JOB_PROCESSAR_CONVERSA = "conversa.processar";
export const JOB_MONTAR_ORCAMENTO = "orcamento.montar";

/** Silêncio esperado depois de uma resposta curta, no lugar do agrupamento, quando ele é maior. */
const ESPERA_RESPOSTA_SEGUNDOS = 8;
const ESPERA_MS = 3000;
/** Cerca de 5 minutos; depois disso a conversa segue sem as mídias que faltam. */
const MAXIMO_ESPERAS = 100;

type DadosProcessarConversa = { mensagem_id: string; imediata: boolean; esperas: number };
type DadosMontarOrcamento = { conversa_id: string; mensagem_id: string; esperas: number };

const enfileirarConversa = async (dados: DadosProcessarConversa, atrasoMs: number) => {
    await filaEntrada.add(JOB_PROCESSAR_CONVERSA, dados, {
        delay: atrasoMs,
        jobId: `${JOB_PROCESSAR_CONVERSA}-${dados.mensagem_id}-${dados.esperas}`,
    });
};

const enfileirarMontagem = async (dados: DadosMontarOrcamento, atrasoMs = 0) => {
    await filaIa.add(JOB_MONTAR_ORCAMENTO, dados, {
        delay: atrasoMs,
        jobId: `${JOB_MONTAR_ORCAMENTO}-${dados.mensagem_id}-${dados.esperas}`,
    });
};

/** Manda ler as mídias já e deixa a resposta para quando a conversa ficar em silêncio. */
export const enfileirarRecebida = async (recebida: Recebida) => {
    if ("sem_acesso" in recebida) {
        return MensagensJobs.enfileirarSemAcesso({ wa_id: recebida.wa_id, motivo: recebida.sem_acesso });
    }

    if ("cadastro" in recebida) {
        const { wa_id, message_id, texto } = recebida.cadastro;

        return enfileirarContinuarCadastro(wa_id, message_id, texto);
    }

    const { mensagem_id, midia_ids, imediata, resposta_curta } = recebida;
    const { agrupamento_segundos } = await ConfiguracaoUtil.buscar(db);
    const espera = resposta_curta ? Math.min(ESPERA_RESPOSTA_SEGUNDOS, agrupamento_segundos) : agrupamento_segundos;

    for (const midiaId of midia_ids) {
        await MidiasJobs.enfileirarExtracao(midiaId);
    }

    await enfileirarConversa({ mensagem_id, imediata, esperas: 0 }, imediata ? 0 : espera * 1000);
};

/** Passa a conversa para a fila `ia` quando não chegou mensagem depois e as mídias já foram lidas. */
export const processarConversa = async ({ data }: Job<DadosProcessarConversa>) => {
    const { mensagem_id, imediata, esperas } = data;
    const { situacao, conversa_id } = await ConversaUtil.avaliar(mensagem_id, imediata);

    if (!conversa_id || situacao === "encerrada") {
        return;
    }

    if (situacao === "lendo_midias" && esperas < MAXIMO_ESPERAS) {
        return enfileirarConversa({ ...data, esperas: esperas + 1 }, ESPERA_MS);
    }

    await enfileirarMontagem({ conversa_id, mensagem_id, esperas: 0 });
};

/** Enfileira o que está gravado para sair: o texto direto, o documento depois do PDF. */
const despacharSaidas = async (conversaId: string, empresaId: string) => {
    for (const { id, orcamento_versao_id, pdf_pronto } of await MensagemUtil.listarSaidasPendentes(conversaId)) {
        if (orcamento_versao_id && !pdf_pronto) {
            await OrcamentosJobs.enfileirarRenderizacao({ empresa_id: empresaId, orcamento_versao_id });
        } else {
            await MensagensJobs.enfileirarEnvio(id);
        }
    }
};

const responder = async (conversa: typeof conversas.$inferSelect) => {
    const pendentes = await ConversaUtil.listarPendentes(conversa.id);
    const ultima = pendentes.at(-1);

    if (!ultima) {
        return;
    }

    if (await ConfiguracaoConversaUtil.responder(conversa, pendentes)) {
        return;
    }

    if (MontagemUtil.mereceAviso(conversa, pendentes)) {
        await MensagemUtil.gravarSaida(db, {
            conversa_id: conversa.id,
            chave_envio: `${ultima.id}-recebido`,
            texto: conversa.orcamento_ids.length > 0 ? ConversaTextoUtil.RECEBIDO_AJUSTE : ConversaTextoUtil.RECEBIDO,
        });
        await despacharSaidas(conversa.id, conversa.empresa_id);
    }

    try {
        await MontagemUtil.responder(conversa, pendentes);
    } catch (erro) {
        logger.error({ conversa_id: conversa.id, erro: (erro as Error).message }, "conversa sem resposta");

        // As mensagens continuam pendentes e entram na próxima tentativa.
        await MensagemUtil.gravarSaida(db, {
            conversa_id: conversa.id,
            chave_envio: `${ultima.id}-falha`,
            texto: ConversaTextoUtil.FALHA,
        });
    }
};

/** Monta a resposta da conversa; enquanto outra montagem dela está rodando, volta para a fila. */
export const processarMontarOrcamento = async ({ data }: Job<DadosMontarOrcamento>) => {
    const { conversa_id, esperas } = data;
    const feito = await ConversaUtil.comExclusividade(conversa_id, async () => {
        const [conversa] = await db.select().from(conversas).where(eq(conversas.id, conversa_id));

        if (conversa) {
            await responder(conversa);
            await despacharSaidas(conversa.id, conversa.empresa_id);
        }
    });

    if (!feito && esperas < MAXIMO_ESPERAS) {
        await enfileirarMontagem({ ...data, esperas: esperas + 1 }, ESPERA_MS);
    }
};
