import { getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";

import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import * as schema from "../../db/schema";

/** Esvazia todas as tabelas e o Redis do ambiente de teste; recusa rodar fora dele. */
export const limparDados = async () => {
    if (env.NODE_ENV !== "test" || !env.DATABASE_URL.endsWith("_teste") || !env.REDIS_URL.endsWith("/1")) {
        throw new Error("limparDados só pode rodar no ambiente de teste.");
    }

    const tabelas = Object.values(schema)
        .filter((item) => is(item, PgTable))
        .map((tabela) => sql.identifier(getTableName(tabela)));

    await db.execute(sql`truncate table ${sql.join(tabelas, sql`, `)} cascade`);
    await redis.flushdb();
};
