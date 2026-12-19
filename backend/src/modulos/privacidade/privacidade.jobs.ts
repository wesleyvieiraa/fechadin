import { formatarDia } from "@fechadin/shared";
import type { Job } from "bullmq";

import { env } from "../../config/env";
import { filaAgendados, filaSaida } from "../../filas/filas";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { provedorEmail } from "../../integracoes/email/email.fabrica";
import { montarCorpo } from "../../integracoes/email/email.layout";
import { TemplateWhatsapp } from "../../integracoes/whatsapp/whatsapp";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import { enfileirarEncerramento } from "../assinaturas/assinaturas.jobs";
import * as ContaUtil from "./conta.util";
import * as InatividadeUtil from "./inatividade.util";
import * as RegistroAcessoUtil from "./registro-acesso.util";

export const JOB_REMOVER_ARQUIVOS = "conta.remover_arquivos";
export const JOB_LIMPAR_ACESSOS = "acessos.limpar";
export const JOB_VERIFICAR_INATIVIDADE = "contas.verificar_inatividade";
export const JOB_AVISAR_INATIVIDADE_EMAIL = "email.avisar_inatividade";
export const JOB_AVISAR_INATIVIDADE_WHATSAPP = "whatsapp.avisar_inatividade";

type DadosRemoverArquivos = { empresa_id: string };
type DadosAvisarInatividade = { empresa_id: string };

const UMA_HORA_MS = 60 * 60 * 1000;

/** Sem a empresa no banco, ninguém mais encontraria os arquivos: insiste por horas. */
const TENTATIVAS = 8;

/** A segunda passada apaga o que um PDF ou uma mídia em andamento gravou depois da primeira. */
export const enfileirarRemocaoArquivos = async (empresaId: string) => {
    const dados: DadosRemoverArquivos = { empresa_id: empresaId };

    await filaAgendados.addBulk(
        [0, UMA_HORA_MS].map((delay) => ({
            name: JOB_REMOVER_ARQUIVOS,
            data: dados,
            opts: { jobId: `${JOB_REMOVER_ARQUIVOS}-${empresaId}-${delay}`, delay, attempts: TENTATIVAS },
        })),
    );
};

export const processarRemoverArquivos = (job: Job<DadosRemoverArquivos>) => {
    return ArmazenamentoUtil.removerEmpresa(job.data.empresa_id);
};

export const processarLimparAcessos = async () => {
    await RegistroAcessoUtil.limpar();
};

/** Um aviso por canal, com id ligado ao instante do aviso: rodar de novo no mesmo dia não manda outro. */
const enfileirarAvisos = async (empresaId: string, avisadaEm: Date) => {
    const dados: DadosAvisarInatividade = { empresa_id: empresaId };

    await filaSaida.addBulk(
        [JOB_AVISAR_INATIVIDADE_EMAIL, JOB_AVISAR_INATIVIDADE_WHATSAPP].map((nome) => ({
            name: nome,
            data: dados,
            opts: { jobId: `${nome}-${empresaId}-${avisadaEm.getTime()}` },
        })),
    );
};

/**
 * Avisa as contas sem uso há 83 dias e exclui as avisadas que chegaram ao prazo. Uma falha não impede as demais
 * empresas; no fim, o job falha com todas juntas para tentar de novo.
 */
export const processarVerificarInatividade = async () => {
    const agora = new Date();
    const { avisar, excluir } = await InatividadeUtil.listar(agora);
    const erros: unknown[] = [];

    for (const empresaId of avisar) {
        try {
            if (await InatividadeUtil.marcarAviso(empresaId, agora)) {
                await enfileirarAvisos(empresaId, agora);
            }
        } catch (erro) {
            erros.push(erro);
        }
    }

    for (const empresaId of excluir) {
        try {
            const { excluida, provedor_assinatura_id } = await ContaUtil.excluirSeInativa(empresaId, agora);

            if (!excluida) {
                continue;
            }

            if (provedor_assinatura_id) {
                await enfileirarEncerramento(provedor_assinatura_id);
            }

            await enfileirarRemocaoArquivos(empresaId);
        } catch (erro) {
            erros.push(erro);
        }
    }

    if (erros.length > 0) {
        throw new AggregateError(erros, `${erros.length} conta(s) sem uso não verificada(s).`);
    }
};

export const processarAvisarInatividadeEmail = async ({ data }: Job<DadosAvisarInatividade>) => {
    const aviso = await InatividadeUtil.buscarAviso(data.empresa_id);

    if (!aviso) {
        return;
    }

    const dia = formatarDia(aviso.excluida_em.toISOString());

    await provedorEmail.enviar({
        para: aviso.dono_email,
        assunto: `Sua conta no FechaDin será excluída em ${dia}`,
        ...montarCorpo({
            titulo: "Sua conta está sem uso",
            paragrafos: [
                `Faz tempo que ninguém usa a sua conta no FechaDin. Se continuar assim, ela será excluída em ${dia}, com os orçamentos, os clientes e os dados da empresa.`,
                `Para manter a conta, basta entrar na plataforma (${env.APP_URL}) ou mandar uma mensagem para o número do FechaDin no WhatsApp.`,
                "Se não quiser mais usar, não precisa fazer nada.",
            ],
        }),
    });
};

export const processarAvisarInatividadeWhatsapp = async ({ data }: Job<DadosAvisarInatividade>) => {
    const aviso = await InatividadeUtil.buscarAviso(data.empresa_id);

    if (!aviso) {
        return;
    }

    await canalMensagem.enviarTemplate({
        wa_id: aviso.wa_id,
        template: TemplateWhatsapp.CONTA_INATIVA,
        parametros: [formatarDia(aviso.excluida_em.toISOString()), env.APP_URL],
    });
};
