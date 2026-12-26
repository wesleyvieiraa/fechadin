import { NOMES_TIPO_ATENDIMENTO, TipoNotificacaoAdmin } from "@fechadin/shared";
import type { Job } from "bullmq";

import { filaSaida } from "../../filas/filas";
import { provedorEmail } from "../../integracoes/email/email.fabrica";
import * as EmailTextos from "../../integracoes/email/email.textos";
import * as NotificacaoAdminUtil from "../notificacoes-admin/notificacao-admin.util";
import * as AtendimentoAdminUtil from "./atendimento-admin.util";

export const JOB_AVISAR_RESPOSTA_ATENDIMENTO = "email.avisar_resposta_atendimento";
export const JOB_ALERTAR_ATENDIMENTO = "atendimento.alertar_admin";

type DadosAvisoAtendimento = { empresa_id: string; mensagem_id: string };

const enfileirar = async (job: string, dados: DadosAvisoAtendimento) => {
    await filaSaida.add(job, dados, { jobId: `${job}-${dados.mensagem_id}` });
};

/** E-mail a quem abriu o atendimento, a cada resposta do suporte. */
export const enfileirarAvisoResposta = (dados: DadosAvisoAtendimento) => {
    return enfileirar(JOB_AVISAR_RESPOSTA_ATENDIMENTO, dados);
};

/** Alerta no sino e no Telegram do admin, a cada mensagem da empresa. */
export const enfileirarAlerta = (dados: DadosAvisoAtendimento) => enfileirar(JOB_ALERTAR_ATENDIMENTO, dados);

export const processarAvisarResposta = async ({ data }: Job<DadosAvisoAtendimento>) => {
    const aviso = await AtendimentoAdminUtil.buscarAviso(data.mensagem_id);

    if (!aviso) {
        return;
    }

    await provedorEmail.enviar({
        para: aviso.email,
        ...EmailTextos.montarRespostaAtendimento({ id: aviso.atendimento_id, assunto: aviso.assunto }),
    });
};

export const processarAlertarAdmin = async ({ data }: Job<DadosAvisoAtendimento>) => {
    const aviso = await AtendimentoAdminUtil.buscarAviso(data.mensagem_id);

    if (!aviso) {
        return;
    }

    await NotificacaoAdminUtil.registrar([
        {
            tipo: TipoNotificacaoAdmin.ATENDIMENTO,
            chave: `atendimento:${data.mensagem_id}`,
            titulo: `Atendimento: ${NOMES_TIPO_ATENDIMENTO[aviso.tipo]}`,
            mensagem: `${aviso.empresa_nome} enviou uma mensagem.`,
            dados: { empresa_id: aviso.empresa_id, atendimento_id: aviso.atendimento_id },
        },
    ]);
};
