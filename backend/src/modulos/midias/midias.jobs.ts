import type { Job } from "bullmq";

import { filaMidia } from "../../filas/filas";
import * as MidiaUtil from "./midia.util";

export const JOB_EXTRAIR_MIDIA = "midia.extrair";
export const JOB_LIMPAR_MIDIAS = "midias.limpar";

type DadosExtrairMidia = { midia_id: string };

export const enfileirarExtracao = async (midiaId: string) => {
    const dados: DadosExtrairMidia = { midia_id: midiaId };

    await filaMidia.add(JOB_EXTRAIR_MIDIA, dados, { jobId: `${JOB_EXTRAIR_MIDIA}-${midiaId}` });
};

/** Na última tentativa a mídia fica marcada como falha, para a conversa seguir sem ela. */
export const processarExtrairMidia = async (job: Job<DadosExtrairMidia>) => {
    try {
        await MidiaUtil.extrair(job.data.midia_id);
    } catch (erro) {
        if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
            await MidiaUtil.marcarFalha(job.data.midia_id);
        }

        throw erro;
    }
};

export const processarLimparMidias = () => MidiaUtil.limpar();
