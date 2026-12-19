import type { EventoConversao } from "@fechadin/shared";
import type { Job } from "bullmq";

import { filaSaida } from "../../filas/filas";
import * as ConversaoUtil from "./conversao.util";

export const JOB_ENVIAR_CONVERSAO = "conversao.enviar";

type DadosEnviarConversao = { empresa_id: string; evento: EventoConversao };

/** O `jobId` junta avisos repetidos enquanto o job espera; o envio confere no banco o que já foi aceito. */
export const enfileirarConversao = async (empresaId: string, evento: EventoConversao) => {
    const dados: DadosEnviarConversao = { empresa_id: empresaId, evento };

    await filaSaida.add(JOB_ENVIAR_CONVERSAO, dados, { jobId: `${JOB_ENVIAR_CONVERSAO}-${empresaId}-${evento}` });
};

export const processarEnviarConversao = ({ data }: Job<DadosEnviarConversao>) => {
    return ConversaoUtil.enviar(data.empresa_id, data.evento);
};
