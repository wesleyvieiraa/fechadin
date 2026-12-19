import { filaSaida } from "../../filas/filas";
import { PROCESSADORES_SAIDA } from "../../filas/workers";
import { emailsEnviados } from "../../integracoes/email/email.falso";
import { mensagensEnviadas } from "../../integracoes/whatsapp/whatsapp.falso";

/** Processa os jobs pendentes da fila `saida` e devolve o que eles enviaram. */
export const processarFilaSaida = async () => {
    mensagensEnviadas.length = 0;
    emailsEnviados.length = 0;

    for (const job of await filaSaida.getJobs(["waiting"])) {
        await PROCESSADORES_SAIDA[job.name]!(job);
        await job.remove();
    }

    return { mensagens: [...mensagensEnviadas], emails: [...emailsEnviados] };
};
