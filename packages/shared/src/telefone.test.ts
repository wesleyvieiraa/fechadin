import { describe, expect, it } from "vitest";

import {
    normalizarWaId,
    aplicarMascaraTelefone,
    ehCelular,
    formatarWaId,
    montarLinkWhatsapp,
    mascararTelefone,
    mascararTelefonesNoTexto,
    montarWaId,
} from "./telefone";

describe("telefone", () => {
    it("monta o número internacional e volta para a tela", () => {
        expect(montarWaId("(42) 99999-1234")).toBe("5542999991234");
        expect(formatarWaId("5542999991234")).toBe("(42) 99999-1234");
        expect(formatarWaId("554232221234")).toBe("(42) 3222-1234");
    });

    it("aplica a máscara enquanto o número está incompleto", () => {
        expect(["", "42", "429", "4299999", "42999991234567"].map(aplicarMascaraTelefone)).toEqual([
            "",
            "42",
            "(42) 9",
            "(42) 9999-9",
            "(42) 99999-1234",
        ]);
    });

    it("põe o nono dígito só no celular que veio sem ele", () => {
        expect(["554299991234", "5542999991234", "554232221234", "14155552671"].map(normalizarWaId)).toEqual([
            "5542999991234",
            "5542999991234",
            "554232221234",
            "14155552671",
        ]);
    });

    it("só abre a conversa direta com celular", () => {
        expect(ehCelular("(42) 99999-1234")).toBe(true);
        expect(ehCelular("4232221234")).toBe(false);
        expect(montarLinkWhatsapp("42999991234", "Oi & tchau")).toBe(
            "https://wa.me/5542999991234?text=Oi%20%26%20tchau",
        );
        expect(montarLinkWhatsapp("4232221234", "Oi")).toBe("https://wa.me/?text=Oi");
        expect(montarLinkWhatsapp(null, "Oi")).toBe("https://wa.me/?text=Oi");
    });
});

describe("máscara de telefone para log", () => {
    it("esconde o meio do número", () => {
        expect(mascararTelefone("5542999991234")).toBe("+55 42 9****-1234");
        expect(mascararTelefone("(42) 3222-1234")).toBe("+55 42 3***-1234");
        expect(mascararTelefone("14155552671")).toBe("+55 14 1****-2671");
        expect(mascararTelefone("4915112345678")).toBe("+49*******5678");
    });

    it("mascara os telefones de um texto e deixa ids e datas como estão", () => {
        const texto =
            'wa_id=5542999991234 telefone "(42) 99999-1234" busca=+55 42 3222-1234 id 0193f2a1-1c2b-7000-8000-123456789012 em 1734567890123';

        expect(mascararTelefonesNoTexto(texto)).toBe(
            'wa_id=+55 42 9****-1234 telefone "+55 42 9****-1234" busca=+55 42 3***-1234 id 0193f2a1-1c2b-7000-8000-123456789012 em 1734567890123',
        );
    });
});
