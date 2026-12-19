import { Writable } from "node:stream";

import { pino } from "pino";
import { describe, expect, it } from "vitest";

import { OPCOES_LOGGER } from "./logger";

const capturar = () => {
    const linhas: string[] = [];
    const destino = new Writable({
        write: (pedaco, _codificacao, terminar) => {
            linhas.push(String(pedaco));
            terminar();
        },
    });

    return { linhas, registro: pino({ ...OPCOES_LOGGER, level: "info" }, destino) };
};

describe("logger", () => {
    it("mascara telefones na mensagem, nos campos, no erro e na URL", () => {
        const { linhas, registro } = capturar();

        registro.info({ wa_id: "5542999991234", url: "/web/clientes?busca=42988887777" }, "mensagem de 42999991234");
        registro.error(new Error("duplicate key: Key (wa_id)=(5542999991234) already exists"));

        const saida = linhas.join("");

        expect(saida).not.toMatch(/999991234|988887777/);
        expect(saida).toContain("+55 42 9****-1234");
        expect(saida).toContain("busca=+55 42 9****-7777");
    });
});
