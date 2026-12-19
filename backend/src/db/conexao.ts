import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "../config/env";
import * as schema from "./schema";

export const clientePostgres = postgres(env.DATABASE_URL, { max: 10 });

export const db = drizzle(clientePostgres, { schema, casing: "snake_case" });

export type Db = typeof db;

export type Transacao = Parameters<Parameters<Db["transaction"]>[0]>[0];
