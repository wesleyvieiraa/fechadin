import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { TestProject } from "vitest/node";

/** Cria o banco de teste quando ele não existe e aplica as migrations pendentes. */
export default async function prepararBanco(projeto: TestProject) {
    const urlTeste = new URL(projeto.config.env.DATABASE_URL!);
    const nomeBanco = urlTeste.pathname.slice(1);
    const urlManutencao = new URL("/postgres", urlTeste);

    const clienteManutencao = postgres(urlManutencao.href, { max: 1 });
    const [bancoExistente] = await clienteManutencao`select 1 from pg_database where datname = ${nomeBanco}`;

    if (!bancoExistente) {
        await clienteManutencao`create database ${clienteManutencao(nomeBanco)}`;
    }

    await clienteManutencao.end();

    const clienteTeste = postgres(urlTeste.href, { max: 1, onnotice: () => {} });

    await migrate(drizzle(clienteTeste), { migrationsFolder: "src/db/migrations" });
    await clienteTeste.end();
}
