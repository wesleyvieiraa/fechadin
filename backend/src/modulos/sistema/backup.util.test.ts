import { writeFile } from "node:fs/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { arquivosEnviados } from "../../integracoes/armazenamento/armazenamento.falso";
import { gerar, montarNome } from "./backup.util";
import { montarAmbientePg } from "./pg-dump.util";
import * as PgDumpUtil from "./pg-dump.util";

vi.mock("./pg-dump.util", async (importarOriginal) => {
    const original = await importarOriginal<typeof PgDumpUtil>();

    return { ...original, exportar: vi.fn() };
});

const exportar = vi.mocked(PgDumpUtil.exportar);

// 02h00 em Brasília de 18/12, ainda 05h00 UTC do mesmo dia; 23h30 de Brasília já é o dia seguinte em UTC.
const MADRUGADA = new Date("2026-12-18T05:00:00Z");
const NOITE = new Date("2026-12-19T02:30:00Z");

describe("montarNome", () => {
    it("usa o dia de Brasília no diário", () => {
        expect(montarNome("diario", MADRUGADA)).toBe("fechadin-20261218-diario.dump");
        expect(montarNome("diario", NOITE)).toBe("fechadin-20261218-diario.dump");
    });

    it("usa data e hora UTC nos avulsos", () => {
        expect(montarNome("deploy", MADRUGADA)).toBe("fechadin-20261218T050000Z-deploy.dump");
    });
});

describe("montarAmbientePg", () => {
    it("separa a URL nas variáveis do libpq, com a senha decodificada", () => {
        expect(montarAmbientePg("postgres://fechadin:s%40nha@postgres:5432/fechadin?sslmode=require")).toEqual({
            PGHOST: "postgres",
            PGPORT: "5432",
            PGUSER: "fechadin",
            PGPASSWORD: "s@nha",
            PGDATABASE: "fechadin",
            PGSSLMODE: "require",
        });
    });
});

describe("gerar", () => {
    beforeEach(() => {
        arquivosEnviados.clear();
        exportar.mockReset();
        exportar.mockImplementation(async (caminho) => writeFile(caminho, "PGDMP conteúdo"));
    });

    it("envia o dump para o prefixo de backups", async () => {
        const resultado = await gerar("diario", MADRUGADA);

        expect(resultado).toEqual({
            chave: "backups/fechadin-20261218-diario.dump",
            tamanho_bytes: Buffer.byteLength("PGDMP conteúdo"),
            repetido: false,
        });
        expect(arquivosEnviados.get(resultado.chave)?.toString()).toBe("PGDMP conteúdo");
    });

    it("não refaz o diário que já existe no mesmo dia", async () => {
        await gerar("diario", MADRUGADA);
        const repetido = await gerar("diario", NOITE);

        expect(repetido.repetido).toBe(true);
        expect(exportar).toHaveBeenCalledTimes(1);
    });

    it("sempre gera um arquivo novo nos avulsos", async () => {
        await gerar("deploy", MADRUGADA);
        await gerar("deploy", new Date("2026-12-18T05:00:01Z"));

        expect(exportar).toHaveBeenCalledTimes(2);
        expect([...arquivosEnviados.keys()]).toHaveLength(2);
    });

    it("não envia nada quando o pg_dump falha", async () => {
        exportar.mockRejectedValue(new Error("pg_dump terminou com código 1"));

        await expect(gerar("diario", MADRUGADA)).rejects.toThrow("código 1");
        expect(arquivosEnviados.size).toBe(0);
    });
});
