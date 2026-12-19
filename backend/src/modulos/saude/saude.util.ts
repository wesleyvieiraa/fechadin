import { sql } from "drizzle-orm";

import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { LIMITE_FALHAS } from "../sistema/alerta-filas.util";
import * as FilaUtil from "../sistema/fila.util";

/** Tempo de cada verificação: com o Redis fora, o ioredis seguraria o comando sem prazo. */
const TEMPO_LIMITE_MS = 3000;

export type EstadoServicos = {
    postgres: boolean;
    redis: boolean;
    /** Total de jobs na lista de falhas; `null` quando não deu para contar. */
    falhas: number | null;
};

export type SaudeSistema = {
    /** `fora` quando Postgres ou Redis não respondem; `alerta` com a fila de falhas acima do limite. */
    status: "ok" | "alerta" | "fora";
    servicos: { postgres: boolean; redis: boolean };
    fila_falhas: { total: number | null; limite: number };
};

/** Resolve com `reserva` se a promessa falhar ou passar do tempo limite. */
const comTempoLimite = <Valor>(promessa: Promise<Valor>, reserva: Valor): Promise<Valor> => {
    const espera = new Promise<Valor>((resolver) => setTimeout(() => resolver(reserva), TEMPO_LIMITE_MS).unref());

    return Promise.race([promessa.catch(() => reserva), espera]);
};

/** Verifica Postgres, Redis e a fila de falhas; nunca lança, devolve `false`/`null` no que não respondeu. */
export const verificarServicos = async (): Promise<EstadoServicos> => {
    const [postgresOk, redisOk, falhas] = await Promise.all([
        comTempoLimite(
            db.execute(sql`select 1`).then(() => true),
            false,
        ),
        comTempoLimite(
            redis.ping().then((resposta) => resposta === "PONG"),
            false,
        ),
        comTempoLimite<number | null>(FilaUtil.contarFalhas(), null),
    ]);

    return { postgres: postgresOk, redis: redisOk, falhas };
};

/** Resumo do `/health`; função pura. */
export const montarSaude = (estado: EstadoServicos): SaudeSistema => {
    const foraDoAr = !estado.postgres || !estado.redis;
    const acimaDoLimite = estado.falhas !== null && estado.falhas > LIMITE_FALHAS;

    return {
        status: foraDoAr ? "fora" : acimaDoLimite ? "alerta" : "ok",
        servicos: { postgres: estado.postgres, redis: estado.redis },
        fila_falhas: { total: estado.falhas, limite: LIMITE_FALHAS },
    };
};
