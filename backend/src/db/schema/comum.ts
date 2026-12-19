import { timestamp, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";

/** Chave primária UUID v7 gerada na aplicação. */
export const colunaId = () =>
    uuid()
        .primaryKey()
        .$defaultFn(() => uuidv7());

/** `criado_em` e `atualizado_em`, presentes em toda tabela. */
export const colunasTempo = {
    criado_em: timestamp({ withTimezone: true }).notNull().defaultNow(),
    atualizado_em: timestamp({ withTimezone: true })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
};
