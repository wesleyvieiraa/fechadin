import type { Job, Queue } from "bullmq";

import { filaEntrada, filaIa, filaMidia, filaPdf, filaSaida } from "../../filas/filas";
import {
    PROCESSADORES_ENTRADA,
    PROCESSADORES_IA,
    PROCESSADORES_MIDIA,
    PROCESSADORES_PDF,
    PROCESSADORES_SAIDA,
} from "../../filas/workers";
import { documentosEnviados, textosEnviados } from "../../integracoes/whatsapp/whatsapp.falso";

type Processadores = Record<string, (job: Job) => Promise<void>>;

const FILAS: [Queue, Processadores][] = [
    [filaMidia, PROCESSADORES_MIDIA],
    [filaEntrada, PROCESSADORES_ENTRADA],
    [filaIa, PROCESSADORES_IA],
    [filaPdf, PROCESSADORES_PDF],
    [filaSaida, PROCESSADORES_SAIDA],
];

const MAXIMO_VOLTAS = 10;

/** Roda as filas da conversa até esvaziarem, sem esperar os atrasos, e devolve o que foi enviado ao WhatsApp. */
export const processarConversa = async () => {
    textosEnviados.length = 0;
    documentosEnviados.length = 0;

    for (let i = 0; i < MAXIMO_VOLTAS; i++) {
        let processados = 0;

        for (const [fila, processadores] of FILAS) {
            for (const job of await fila.getJobs(["waiting", "delayed"], 0, -1, true)) {
                await job.remove();
                await processadores[job.name]!(job);

                processados += 1;
            }
        }

        if (processados === 0) {
            break;
        }
    }

    return { textos: textosEnviados.map(({ texto }) => texto), documentos: [...documentosEnviados] };
};
