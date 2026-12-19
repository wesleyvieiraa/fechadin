import { describe, expect, it } from "vitest";

import { converterContato } from "./ClientesUtils";

describe("converterContato", () => {
    it("tira o código do país e o zero da operadora", () => {
        const converter = (telefone: string) => converterContato({ tel: [telefone] }).telefone;

        expect(converter("+55 42 98888-0000")).toBe("(42) 98888-0000");
        expect(converter("042 98888 0000")).toBe("(42) 98888-0000");
        expect(converter("(55) 98888-0000")).toBe("(55) 98888-0000");
        expect(converter("+55 42 3222-0000")).toBe("(42) 3222-0000");
    });

    it("deixa de fora o que o contato não tem", () => {
        expect(converterContato({ name: [" Ana "], tel: [], email: [] })).toEqual({ nome: "Ana" });
    });
});
