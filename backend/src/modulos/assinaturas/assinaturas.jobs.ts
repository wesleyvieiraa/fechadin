import { EventoConversao, StatusFatura } from "@fechadin/shared";
import { type Job, UnrecoverableError } from "bullmq";

import { db } from "../../db/conexao";
import { filaPagamentos, filaSaida } from "../../filas/filas";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { provedorSubcontas } from "../../integracoes/pagamentos/subcontas.fabrica";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { enfileirarConversao } from "../conversoes/conversoes.jobs";
import * as RecebimentosJobs from "../recebimentos/recebimentos.jobs";
import * as AssinaturaAvisoUtil from "./assinatura-aviso.util";
import * as AtrasoUtil from "./atraso.util";
import * as EventoWebhookUtil from "./evento-webhook.util";
import * as PagamentoUtil from "./pagamento.util";

export const JOB_PROCESSAR_PAGAMENTO = "pagamento.webhook";
export const JOB_ENCERRAR_COBRANCA = "assinatura.encerrar_cobranca";
export const JOB_VERIFICAR_ATRASO = "assinaturas.verificar_atraso";
export const JOB_AVISAR_ASSINATURA = "whatsapp.avisar_assinatura";
export const JOB_REENVIAR_COBRANCA = "whatsapp.reenviar_cobranca";

type DadosProcessarPagamento = { evento_webhook_id: string };
type DadosEncerrarCobranca = { provedor_assinatura_id: string };
type DadosReenviarCobranca = { fatura_id: string };
type DadosAvisarAssinatura = { empresa_id: string; aviso: AtrasoUtil.AvisoAssinatura };

/** Sem a conta no banco, ninguém mais acharia a cobrança: insiste por horas. */
const TENTATIVAS_ENCERRAR = 8;

export const montarIdJobPagamento = (eventoWebhookId: string) => `${JOB_PROCESSAR_PAGAMENTO}-${eventoWebhookId}`;

export const enfileirarPagamento = async (eventoWebhookId: string) => {
    const dados: DadosProcessarPagamento = { evento_webhook_id: eventoWebhookId };

    await filaPagamentos.add(JOB_PROCESSAR_PAGAMENTO, dados, { jobId: montarIdJobPagamento(eventoWebhookId) });
};

export const processarPagamento = async ({ data }: Job<DadosProcessarPagamento>) => {
    const guardado = await EventoWebhookUtil.buscar(data.evento_webhook_id);

    if (guardado?.conta_pagamento_id) {
        const aviso = provedorSubcontas.webhook.interpretar(guardado.conteudo);

        if (!aviso) {
            throw new UnrecoverableError("Aviso de conta de recebimento ilegível.");
        }

        await RecebimentosJobs.processarAviso(guardado.conta_pagamento_id, aviso);
        await EventoWebhookUtil.marcarProcessado(data.evento_webhook_id);

        return;
    }

    const evento = provedorPagamento.webhook.interpretar(guardado?.conteudo);

    if (!evento) {
        throw new UnrecoverableError("Aviso de pagamento ilegível.");
    }

    const empresaId = await PagamentoUtil.registrar(evento.cobranca);

    await EventoWebhookUtil.marcarProcessado(data.evento_webhook_id);

    if (empresaId) {
        TempoRealUtil.emitirParaEmpresa(empresaId, "assinatura.atualizada", { empresa_id: empresaId });
        TempoRealUtil.emitirParaAdmin("painel.atualizado");
    }

    if (empresaId && evento.cobranca.status === StatusFatura.PAGA) {
        await enfileirarConversao(empresaId, EventoConversao.ASSINATURA);
    }
};

/** Para a cobrança de uma conta que não existe mais. */
export const enfileirarEncerramento = async (provedorAssinaturaId: string) => {
    const dados: DadosEncerrarCobranca = { provedor_assinatura_id: provedorAssinaturaId };

    await filaPagamentos.add(JOB_ENCERRAR_COBRANCA, dados, {
        jobId: `${JOB_ENCERRAR_COBRANCA}-${provedorAssinaturaId}`,
        attempts: TENTATIVAS_ENCERRAR,
    });
};

export const processarEncerramento = ({ data }: Job<DadosEncerrarCobranca>) => {
    return provedorPagamento.cancelarAssinatura(data.provedor_assinatura_id);
};

/** Uma empresa com erro não impede as outras; o erro sai no fim, para o job tentar de novo. */
export const processarVerificarAtraso = async () => {
    const erros: unknown[] = [];

    for (const empresaId of await AtrasoUtil.listarVencidas()) {
        try {
            const aviso = await db.transaction((transacao) => AtrasoUtil.verificar(transacao, empresaId));

            TempoRealUtil.emitirParaEmpresa(empresaId, "assinatura.atualizada", { empresa_id: empresaId });

            if (aviso) {
                TempoRealUtil.emitirParaAdmin("painel.atualizado");
                await filaSaida.add(JOB_AVISAR_ASSINATURA, { empresa_id: empresaId, aviso });
            }
        } catch (erro) {
            erros.push(erro);
        }
    }

    if (erros.length > 0) {
        throw new AggregateError(erros, `${erros.length} assinatura(s) não verificada(s).`);
    }
};

export const processarAvisarAssinatura = async ({ data }: Job<DadosAvisarAssinatura>) => {
    const mensagem = await AssinaturaAvisoUtil.montar(data.empresa_id, data.aviso);

    if (mensagem) {
        await canalMensagem.enviarTemplate(mensagem);
    }
};

export const enfileirarReenvioCobranca = async (faturaId: string) => {
    const dados: DadosReenviarCobranca = { fatura_id: faturaId };

    await filaSaida.add(JOB_REENVIAR_COBRANCA, dados);
};

export const processarReenviarCobranca = async ({ data }: Job<DadosReenviarCobranca>) => {
    const mensagem = await AssinaturaAvisoUtil.montarCobranca(data.fatura_id);

    if (mensagem) {
        await canalMensagem.enviarTemplate(mensagem);
    }
};
