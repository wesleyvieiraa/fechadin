import type { Job } from "bullmq";

import { filaPdf, filaSaida } from "../../filas/filas";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import * as MensagensJobs from "../conversas/mensagens.jobs";
import * as OrcamentoAvisoUtil from "./orcamento-aviso.util";
import * as OrcamentoPdfUtil from "./orcamento-pdf.util";
import * as OrcamentoUtil from "./orcamento.util";

export const JOB_RENDERIZAR_ORCAMENTO = "orcamento.renderizar";
export const JOB_AVISAR_ORCAMENTO = "whatsapp.avisar_orcamento";
export const JOB_EXPIRAR_ORCAMENTOS = "orcamentos.expirar";

type DadosRenderizarOrcamento = { empresa_id: string; orcamento_versao_id: string };
type DadosAvisarOrcamento = { empresa_id: string; orcamento_evento_id: string };

/** Uma versão já na fila não entra de novo; a que esgotou as tentativas volta para a fila. */
export const enfileirarRenderizacao = async (dados: DadosRenderizarOrcamento) => {
    const jobId = `${JOB_RENDERIZAR_ORCAMENTO}-${dados.orcamento_versao_id}`;
    const jobAnterior = await filaPdf.getJob(jobId);

    if (await jobAnterior?.isFailed()) {
        await jobAnterior!.remove();
    }

    await filaPdf.add(JOB_RENDERIZAR_ORCAMENTO, dados, { jobId });
};

/** Gera o PDF e, no orçamento feito pela conversa, manda o arquivo ou o aviso de que ele não saiu. */
export const processarRenderizarOrcamento = async (job: Job<DadosRenderizarOrcamento>) => {
    const { empresa_id, orcamento_versao_id } = job.data;

    try {
        const identificacao = await OrcamentoPdfUtil.renderizar(empresa_id, orcamento_versao_id);

        if (identificacao) {
            TempoRealUtil.emitirParaEmpresa(empresa_id, "orcamento.gerado", identificacao);
            TempoRealUtil.emitirParaAdmin("painel.atualizado");
        }
    } catch (erro) {
        if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
            await MensagensJobs.enfileirarFalhaDaVersao(orcamento_versao_id);
        }

        throw erro;
    }

    await MensagensJobs.enfileirarEnvioDaVersao(orcamento_versao_id);
};

/** Avisa a empresa no WhatsApp; cada evento entra na fila uma vez. */
export const enfileirarAviso = async ({ empresa_id, orcamento_evento_id }: DadosAvisarOrcamento) => {
    const dados: DadosAvisarOrcamento = { empresa_id, orcamento_evento_id };

    await filaSaida.add(JOB_AVISAR_ORCAMENTO, dados, { jobId: `${JOB_AVISAR_ORCAMENTO}-${orcamento_evento_id}` });
};

export const processarAvisarOrcamento = async (job: Job<DadosAvisarOrcamento>) => {
    const mensagem = await OrcamentoAvisoUtil.montar(job.data.empresa_id, job.data.orcamento_evento_id);

    if (mensagem) {
        await canalMensagem.enviarTemplate(mensagem);
    }
};

export const processarExpirarOrcamentos = () => OrcamentoUtil.expirarVencidos();
