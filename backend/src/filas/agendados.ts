import { JOB_VERIFICAR_ATRASO } from "../modulos/assinaturas/assinaturas.jobs";
import { JOB_SINCRONIZAR_CAMBIO } from "../modulos/cambio/cambio.jobs";
import { JOB_VERIFICAR_GASTOS_IA } from "../modulos/ia/ia.jobs";
import { JOB_LIMPAR_MIDIAS } from "../modulos/midias/midias.jobs";
import { JOB_EXPIRAR_ORCAMENTOS } from "../modulos/orcamentos/orcamentos.jobs";
import { JOB_LIMPAR_ACESSOS, JOB_VERIFICAR_INATIVIDADE } from "../modulos/privacidade/privacidade.jobs";
import { JOB_BACKUP_BANCO } from "../modulos/sistema/backup.jobs";
import { filaAgendados } from "./filas";

const FUSO = "America/Sao_Paulo";

/** Expressões cron com segundos, no horário de Brasília. */
const AGENDA = [
    { id: JOB_EXPIRAR_ORCAMENTOS, job: JOB_EXPIRAR_ORCAMENTOS, horario: "0 5 * * * *" },
    { id: JOB_SINCRONIZAR_CAMBIO, job: JOB_SINCRONIZAR_CAMBIO, horario: "0 30 13 * * *" },
    { id: `${JOB_SINCRONIZAR_CAMBIO}.fim_do_dia`, job: JOB_SINCRONIZAR_CAMBIO, horario: "0 0 18 * * *" },
    { id: JOB_VERIFICAR_GASTOS_IA, job: JOB_VERIFICAR_GASTOS_IA, horario: "0 0 * * * *" },
    // De madrugada, com pouco uso do banco, e antes das limpezas das 3h20 e 3h40.
    { id: JOB_BACKUP_BANCO, job: JOB_BACKUP_BANCO, horario: "0 0 3 * * *" },
    { id: JOB_LIMPAR_MIDIAS, job: JOB_LIMPAR_MIDIAS, horario: "0 20 3 * * *" },
    { id: JOB_LIMPAR_ACESSOS, job: JOB_LIMPAR_ACESSOS, horario: "0 40 3 * * *" },
    // Em horário comercial, porque o aviso vai pelo WhatsApp.
    { id: JOB_VERIFICAR_INATIVIDADE, job: JOB_VERIFICAR_INATIVIDADE, horario: "0 0 10 * * *" },
    // Só em horário comercial, porque o atraso e o bloqueio avisam no WhatsApp.
    { id: JOB_VERIFICAR_ATRASO, job: JOB_VERIFICAR_ATRASO, horario: "0 10 9-20 * * *" },
];

/** Registra os jobs repetidos; o id fixo impede que reiniciar o worker duplique a agenda. */
export const registrarAgendados = async () => {
    for (const { id, job, horario } of AGENDA) {
        await filaAgendados.upsertJobScheduler(id, { pattern: horario, tz: FUSO }, { name: job });
    }

    // Sem esperar o próximo horário: um banco novo ainda não tem nenhuma cotação.
    await filaAgendados.add(JOB_SINCRONIZAR_CAMBIO, {});
};
