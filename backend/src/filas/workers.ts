import { NomeFila } from "@fechadin/shared";
import { type Job, Worker, type WorkerOptions } from "bullmq";

import { redis } from "../config/redis";
import { executarComContexto } from "../utils/contexto-execucao";
import {
    JOB_AVISAR_ASSINATURA,
    JOB_ENCERRAR_COBRANCA,
    JOB_PROCESSAR_PAGAMENTO,
    JOB_REENVIAR_COBRANCA,
    JOB_VERIFICAR_ATRASO,
    processarAvisarAssinatura,
    processarEncerramento,
    processarPagamento,
    processarReenviarCobranca,
    processarVerificarAtraso,
} from "../modulos/assinaturas/assinaturas.jobs";
import {
    JOB_AGENDAR_RASCUNHO,
    JOB_REDIGIR_POST,
    JOB_REVISAR_POST,
    JOB_SINCRONIZAR_BUSCAS,
    JOB_VERIFICAR_REVISOES,
    processarAcompanharPublicacao,
    processarAgendarRascunho,
    processarPublicarSite,
    processarRedigirPost,
    processarRevisarPost,
    processarSincronizarBuscas,
    processarVerificarRevisoes,
} from "../modulos/blog/blog.jobs";
import { JOB_ACOMPANHAR_PUBLICACAO, JOB_PUBLICAR_SITE } from "../modulos/blog/publicacao.util";
import {
    JOB_CONTINUAR_CADASTRO,
    JOB_RESPONDER_CADASTRO,
    processarContinuarCadastro,
    processarResponderCadastro,
} from "../modulos/cadastro/cadastro-whatsapp.jobs";
import {
    JOB_ALERTAR_ATENDIMENTO,
    JOB_AVISAR_RESPOSTA_ATENDIMENTO,
    processarAlertarAdmin,
    processarAvisarResposta,
} from "../modulos/atendimentos/atendimentos.jobs";
import {
    JOB_ATUALIZAR_INDICES,
    JOB_GERAR_EMBEDDINGS,
    JOB_INDEXAR_HISTORICO,
    processarAtualizarIndices,
    processarGerarEmbeddings,
    processarIndexarHistorico,
} from "../modulos/catalogo/catalogo.jobs";
import { JOB_ENVIAR_CONVERSAO, processarEnviarConversao } from "../modulos/conversoes/conversoes.jobs";
import { JOB_SINCRONIZAR_CAMBIO, processarSincronizarCambio } from "../modulos/cambio/cambio.jobs";
import { JOB_VERIFICAR_GASTOS_IA, processarVerificarGastosIa } from "../modulos/ia/ia.jobs";
import {
    JOB_ENVIAR_CODIGO_EMAIL,
    JOB_ENVIAR_CODIGO_WHATSAPP,
    processarCodigoEmail,
    processarCodigoWhatsapp,
} from "../modulos/codigo-verificacao/codigo-verificacao.jobs";
import {
    JOB_MONTAR_ORCAMENTO,
    JOB_PROCESSAR_CONVERSA,
    processarConversa,
    processarMontarOrcamento,
} from "../modulos/conversas/conversas.jobs";
import {
    JOB_AVISAR_SEM_ACESSO,
    JOB_ENVIAR_MENSAGEM,
    processarAvisarSemAcesso,
    processarEnviarMensagem,
} from "../modulos/conversas/mensagens.jobs";
import {
    JOB_EXTRAIR_MIDIA,
    JOB_LIMPAR_MIDIAS,
    processarExtrairMidia,
    processarLimparMidias,
} from "../modulos/midias/midias.jobs";
import {
    JOB_AVISAR_ORCAMENTO,
    JOB_EXPIRAR_ORCAMENTOS,
    JOB_RENDERIZAR_ORCAMENTO,
    processarAvisarOrcamento,
    processarExpirarOrcamentos,
    processarRenderizarOrcamento,
} from "../modulos/orcamentos/orcamentos.jobs";
import {
    JOB_AVISAR_INATIVIDADE_EMAIL,
    JOB_AVISAR_INATIVIDADE_WHATSAPP,
    JOB_LIMPAR_ACESSOS,
    JOB_REMOVER_ARQUIVOS,
    JOB_VERIFICAR_INATIVIDADE,
    processarAvisarInatividadeEmail,
    processarAvisarInatividadeWhatsapp,
    processarLimparAcessos,
    processarRemoverArquivos,
    processarVerificarInatividade,
} from "../modulos/privacidade/privacidade.jobs";
import { JOB_BACKUP_BANCO, processarBackupBanco } from "../modulos/sistema/backup.jobs";
import { JOB_LIMPAR_GATEWAY_LOGS, processarLimparGatewayLogs } from "../modulos/sistema/gateway-log.jobs";
import { JOB_ENCAMINHAR_PEDIDO_TITULAR, processarEncaminharPedido } from "../modulos/titulares/titulares.jobs";
import { calcularEspera } from "./filas";

type Processadores = Record<string, (job: Job) => Promise<void>>;

export const PROCESSADORES_ENTRADA: Processadores = {
    [JOB_PROCESSAR_CONVERSA]: processarConversa,
    [JOB_CONTINUAR_CADASTRO]: processarContinuarCadastro,
};

export const PROCESSADORES_MIDIA: Processadores = {
    [JOB_EXTRAIR_MIDIA]: processarExtrairMidia,
};

export const PROCESSADORES_IA: Processadores = {
    [JOB_MONTAR_ORCAMENTO]: processarMontarOrcamento,
    [JOB_GERAR_EMBEDDINGS]: processarGerarEmbeddings,
    [JOB_INDEXAR_HISTORICO]: processarIndexarHistorico,
    [JOB_REDIGIR_POST]: processarRedigirPost,
    [JOB_REVISAR_POST]: processarRevisarPost,
};

export const PROCESSADORES_SAIDA: Processadores = {
    [JOB_ENVIAR_CODIGO_WHATSAPP]: processarCodigoWhatsapp,
    [JOB_ENVIAR_CODIGO_EMAIL]: processarCodigoEmail,
    [JOB_AVISAR_ORCAMENTO]: processarAvisarOrcamento,
    [JOB_ENVIAR_MENSAGEM]: processarEnviarMensagem,
    [JOB_AVISAR_SEM_ACESSO]: processarAvisarSemAcesso,
    [JOB_RESPONDER_CADASTRO]: processarResponderCadastro,
    [JOB_AVISAR_ASSINATURA]: processarAvisarAssinatura,
    [JOB_REENVIAR_COBRANCA]: processarReenviarCobranca,
    [JOB_AVISAR_INATIVIDADE_EMAIL]: processarAvisarInatividadeEmail,
    [JOB_AVISAR_INATIVIDADE_WHATSAPP]: processarAvisarInatividadeWhatsapp,
    [JOB_ENCAMINHAR_PEDIDO_TITULAR]: processarEncaminharPedido,
    [JOB_ENVIAR_CONVERSAO]: processarEnviarConversao,
    [JOB_AVISAR_RESPOSTA_ATENDIMENTO]: processarAvisarResposta,
    [JOB_ALERTAR_ATENDIMENTO]: processarAlertarAdmin,
};

export const PROCESSADORES_PAGAMENTOS: Processadores = {
    [JOB_PROCESSAR_PAGAMENTO]: processarPagamento,
    [JOB_ENCERRAR_COBRANCA]: processarEncerramento,
};

export const PROCESSADORES_PDF: Processadores = {
    [JOB_RENDERIZAR_ORCAMENTO]: processarRenderizarOrcamento,
};

export const PROCESSADORES_AGENDADOS: Processadores = {
    [JOB_EXPIRAR_ORCAMENTOS]: processarExpirarOrcamentos,
    [JOB_ATUALIZAR_INDICES]: processarAtualizarIndices,
    [JOB_SINCRONIZAR_CAMBIO]: processarSincronizarCambio,
    [JOB_LIMPAR_MIDIAS]: processarLimparMidias,
    [JOB_REMOVER_ARQUIVOS]: processarRemoverArquivos,
    [JOB_VERIFICAR_ATRASO]: processarVerificarAtraso,
    [JOB_VERIFICAR_GASTOS_IA]: processarVerificarGastosIa,
    [JOB_LIMPAR_ACESSOS]: processarLimparAcessos,
    [JOB_LIMPAR_GATEWAY_LOGS]: processarLimparGatewayLogs,
    [JOB_VERIFICAR_INATIVIDADE]: processarVerificarInatividade,
    [JOB_BACKUP_BANCO]: processarBackupBanco,
    [JOB_AGENDAR_RASCUNHO]: processarAgendarRascunho,
    [JOB_VERIFICAR_REVISOES]: processarVerificarRevisoes,
    [JOB_SINCRONIZAR_BUSCAS]: processarSincronizarBuscas,
    [JOB_PUBLICAR_SITE]: processarPublicarSite,
    [JOB_ACOMPANHAR_PUBLICACAO]: processarAcompanharPublicacao,
};

/** Ritmo de envio do WhatsApp e do e-mail, somando todos os processos. */
const RITMO_SAIDA = { max: 10, duration: 1000 };

const criarWorker = (
    fila: string,
    concorrencia: number,
    processadores: Processadores,
    opcoes?: Pick<WorkerOptions, "limiter">,
) => {
    const processar = async (job: Job) => {
        const processador = processadores[job.name];

        if (!processador) {
            throw new Error(`Job sem processador na fila ${fila}: ${job.name}`);
        }

        const dados = (job.data ?? {}) as { empresa_id?: unknown };
        const contexto = {
            job_id: job.id,
            fila,
            job: job.name,
            empresa_id: typeof dados.empresa_id === "string" ? dados.empresa_id : undefined,
        };

        await executarComContexto(contexto, () => processador(job));
    };

    return new Worker(fila, processar, {
        connection: redis,
        concurrency: concorrencia,
        ...opcoes,
        settings: { backoffStrategy: calcularEspera },
    });
};

/** Cria um `Worker` do BullMQ por fila e liga cada job ao processador do módulo dono. */
export const iniciarWorkers = (): Worker[] => {
    return [
        criarWorker(NomeFila.ENTRADA, 10, PROCESSADORES_ENTRADA),
        criarWorker(NomeFila.MIDIA, 3, PROCESSADORES_MIDIA),
        criarWorker(NomeFila.IA, 5, PROCESSADORES_IA),
        criarWorker(NomeFila.SAIDA, 5, PROCESSADORES_SAIDA, { limiter: RITMO_SAIDA }),
        criarWorker(NomeFila.PAGAMENTOS, 3, PROCESSADORES_PAGAMENTOS),
        criarWorker(NomeFila.PDF, 2, PROCESSADORES_PDF),
        criarWorker(NomeFila.AGENDADOS, 1, PROCESSADORES_AGENDADOS),
    ];
};
