import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PROMPTS_IA } from "./ia.prompts";

const PASTA_MIGRATIONS = join(import.meta.dirname, "../../db/migrations");

const migrations = readdirSync(PASTA_MIGRATIONS)
    .filter((arquivo) => arquivo.endsWith(".sql"))
    .map((arquivo) => readFileSync(join(PASTA_MIGRATIONS, arquivo), "utf8").replaceAll("\r\n", "\n"));

describe("PROMPTS_IA", () => {
    const publicados = Object.entries(PROMPTS_IA).filter(([, { versao }]) => versao > 1);

    it.each(publicados)("%s tem uma migration com a versão atual do texto", (tarefa, { versao, texto }) => {
        const trecho = `"tarefa", ${versao}, $prompt$${texto}$prompt$\nFROM "ia_tarefas" WHERE "tarefa" = '${tarefa}'`;

        expect(migrations.some((migration) => migration.includes(trecho))).toBe(true);
    });
});
