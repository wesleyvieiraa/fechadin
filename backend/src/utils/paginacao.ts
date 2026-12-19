import { type AnyColumn, count, type SQL, sql } from "drizzle-orm";
import type { PgSelect } from "drizzle-orm/pg-core";

import { db } from "../db/conexao";

type Pagina = { page: number; rows: number };

/** Executa a consulta (criada com `.$dynamic()`) na página pedida e conta o total sem a paginação. */
export const paginar = async <Consulta extends PgSelect>(consulta: Consulta, { page, rows }: Pagina) => {
    const consultaTotal = db.select({ total: count() }).from(sql`(${consulta.getSQL()}) as consulta`);

    const [data, [contagem]] = await Promise.all([
        consulta.limit(rows).offset((page - 1) * rows) as unknown as Promise<Awaited<Consulta>>,
        consultaTotal,
    ]);

    return { data, total: contagem?.total ?? 0, page, rows };
};

/** Condição "contém o texto", sem diferenciar maiúsculas nem acentos; `undefined` com busca vazia. */
export const contemTexto = (coluna: AnyColumn | SQL, busca: string): SQL | undefined => {
    if (!busca) {
        return undefined;
    }

    const padrao = `%${busca.replace(/[\\%_]/g, "\\$&")}%`;

    return sql`unaccent(${coluna}) ilike unaccent(${padrao})`;
};
