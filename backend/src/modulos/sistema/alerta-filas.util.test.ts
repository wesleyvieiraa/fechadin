import { NOMES_FILA, type NomeFila, TipoNotificacaoAdmin } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import { montarAlertas } from "./alerta-filas.util";
import { calcularEspera } from "./fila.util";

const AGORA = new Date("2026-12-18T13:20:00Z");
const MINUTO = 60 * 1000;

const esperasZeradas = () => Object.fromEntries(NOMES_FILA.map((fila) => [fila, 0])) as Record<NomeFila, number>;

describe("montarAlertas", () => {
    it("não alerta com até 10 falhas e nenhuma espera longa", () => {
        expect(montarAlertas(10, { ...esperasZeradas(), pdf: 5 * MINUTO }, AGORA)).toEqual([]);
    });

    it("alerta a fila de falhas acima de 10, uma vez por hora", () => {
        const [alerta] = montarAlertas(11, esperasZeradas(), AGORA);

        expect(alerta).toMatchObject({
            tipo: TipoNotificacaoAdmin.FILA_FALHAS,
            chave: "fila_falhas:2026-12-18T13",
        });
        expect(alerta!.mensagem).toContain("11 jobs");
    });

    it("alerta cada fila com job esperando mais de 5 min", () => {
        const alertas = montarAlertas(0, { ...esperasZeradas(), pdf: 5 * MINUTO + 1, saida: 12 * MINUTO }, AGORA);

        expect(alertas.map((alerta) => alerta.chave)).toEqual([
            "fila_parada:pdf:2026-12-18T13",
            "fila_parada:saida:2026-12-18T13",
        ]);
        expect(alertas[1]!.mensagem).toContain("12 min");
        expect(alertas[1]!.dados).toEqual({ fila: "saida" });
    });
});

describe("calcularEspera", () => {
    const agora = AGORA.getTime();

    it("conta a partir da criação", () => {
        expect(calcularEspera({ timestamp: agora - 3 * MINUTO, delay: 0, processedOn: undefined }, agora)).toBe(
            3 * MINUTO,
        );
    });

    it("desconta o delay", () => {
        expect(
            calcularEspera({ timestamp: agora - 3 * MINUTO, delay: 2 * MINUTO, processedOn: undefined }, agora),
        ).toBe(MINUTO);
    });

    it("numa nova tentativa, conta a partir da tentativa anterior", () => {
        expect(
            calcularEspera({ timestamp: agora - 60 * MINUTO, delay: 8000, processedOn: agora - 2 * MINUTO }, agora),
        ).toBe(2 * MINUTO);
    });

    it("nunca devolve negativo para job ainda no delay", () => {
        expect(calcularEspera({ timestamp: agora, delay: MINUTO, processedOn: undefined }, agora)).toBe(0);
    });
});
