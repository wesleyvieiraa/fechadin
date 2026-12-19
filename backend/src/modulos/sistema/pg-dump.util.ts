import { spawn } from "node:child_process";

import { env } from "../../config/env";

const LIMITE_SAIDA_ERRO = 4000;

/**
 * Variáveis do libpq a partir da URL do banco. A senha vai pelo ambiente do processo filho, nunca pela linha de
 * comando, que qualquer processo da máquina enxerga.
 */
export const montarAmbientePg = (urlBanco: string): Record<string, string> => {
    const url = new URL(urlBanco);
    const ambiente: Record<string, string> = {
        PGHOST: decodeURIComponent(url.hostname),
        PGPORT: url.port || "5432",
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    };
    const modoSsl = url.searchParams.get("sslmode");

    if (modoSsl) {
        ambiente.PGSSLMODE = modoSsl;
    }

    return ambiente;
};

/**
 * Roda o `pg_dump` do banco de `DATABASE_URL` em formato custom (comprimido, lido pelo `pg_restore`) e grava em
 * `caminhoArquivo`. Lança erro com a saída de erro do `pg_dump` quando ele termina com código diferente de zero.
 */
export const exportar = (caminhoArquivo: string): Promise<void> => {
    const executavel = env.PG_DUMP_CAMINHO || "pg_dump";
    const argumentos = ["--format=custom", "--compress=9", "--no-owner", `--file=${caminhoArquivo}`];

    return new Promise((resolver, rejeitar) => {
        const processo = spawn(executavel, argumentos, {
            env: { ...process.env, ...montarAmbientePg(env.DATABASE_URL) },
            stdio: ["ignore", "ignore", "pipe"],
        });
        let saidaErro = "";

        processo.stderr.on("data", (trecho: Buffer) => {
            saidaErro = `${saidaErro}${trecho.toString()}`.slice(-LIMITE_SAIDA_ERRO);
        });
        processo.on("error", (erro) => rejeitar(new Error(`Não foi possível rodar o ${executavel}: ${erro.message}`)));
        processo.on("close", (codigo) => {
            if (codigo === 0) {
                resolver();

                return;
            }

            rejeitar(new Error(`pg_dump terminou com código ${codigo}: ${saidaErro.trim()}`));
        });
    });
};
