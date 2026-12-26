import { describe, expect, it } from "vitest";

import { TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES } from "../constantes";
import { esquemaAtendimento } from "./atendimento";

const DADOS = { tipo: "problema", assunto: "PDF em branco", mensagem: "O PDF abre vazio.", anexos: [] };
const PNG = "data:image/png;base64,";

const validar = (dados: object) => esquemaAtendimento.safeParse({ ...DADOS, ...dados }).success;

describe("esquemaAtendimento", () => {
    it("exige tipo, assunto e mensagem", () => {
        expect(validar({})).toBe(true);
        expect(validar({ tipo: "outro" })).toBe(false);
        expect(validar({ assunto: "  " })).toBe(false);
        expect(validar({ mensagem: "" })).toBe(false);
    });

    it("limita a quantidade, o formato e o tamanho dos anexos", () => {
        const noLimite = "A".repeat(Math.ceil(TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES / 3) * 4);

        expect(validar({ anexos: Array(3).fill(`${PNG}AAAA`) })).toBe(true);
        expect(validar({ anexos: Array(4).fill(`${PNG}AAAA`) })).toBe(false);
        expect(validar({ anexos: ["data:image/svg+xml;base64,AAAA"] })).toBe(false);
        expect(validar({ anexos: [`${PNG}${noLimite}`] })).toBe(true);
        expect(validar({ anexos: [`${PNG}${noLimite}AAAA`] })).toBe(false);
    });
});
