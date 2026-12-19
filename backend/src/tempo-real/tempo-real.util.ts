import type { EventosTempoReal, EventosTempoRealAdmin } from "@fechadin/shared";
import { Emitter } from "@socket.io/redis-emitter";

import { redis } from "../config/redis";

/** Canal do Redis do servidor do admin, separado do da plataforma. */
export const PREFIXO_CANAL_ADMIN = "socket.io-admin";

const emissor = new Emitter<EventosTempoReal>(redis);
/** O servidor do admin é outro `Server`, com o próprio caminho: o emissor precisa do mesmo prefixo de canal. */
const emissorAdmin = new Emitter<EventosTempoRealAdmin>(redis, { key: PREFIXO_CANAL_ADMIN });

export const SALA_ADMIN = "admin";

export const montarSalaEmpresa = (empresaId: string) => `empresa:${empresaId}`;

/** Avisa pelo Redis as telas abertas da empresa; funciona na API e nos workers. Chame depois do commit. */
export const emitirParaEmpresa = <Evento extends keyof EventosTempoReal>(
    empresaId: string,
    evento: Evento,
    ...dados: Parameters<EventosTempoReal[Evento]>
) => {
    emissor.to(montarSalaEmpresa(empresaId)).emit(evento, ...dados);
};

/** Avisa os administradores com o admin aberto; funciona na API e nos workers. Chame depois do commit. */
export const emitirParaAdmin = <Evento extends keyof EventosTempoRealAdmin>(
    evento: Evento,
    ...dados: Parameters<EventosTempoRealAdmin[Evento]>
) => {
    emissorAdmin.to(SALA_ADMIN).emit(evento, ...dados);
};
