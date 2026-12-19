import { describe, expect, it } from "vitest";

import { mascararUrl } from "./monitoramento";

describe("mascararUrl", () => {
    it("tira query e âncora", () => {
        expect(mascararUrl("https://app.fechadin.com.br/orcamentos?busca=ana#previa")).toBe(
            "https://app.fechadin.com.br/orcamentos",
        );
    });

    it("troca tokens e ids do caminho", () => {
        expect(mascararUrl("https://app.fechadin.com.br/o/Xk2_aB9cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV2wX3yZ4")).toBe(
            "https://app.fechadin.com.br/o/:id",
        );
        expect(mascararUrl("https://app.fechadin.com.br/orcamentos/01a2b3c4-0000-7000-8000-000000000001/editar")).toBe(
            "https://app.fechadin.com.br/orcamentos/:id/editar",
        );
        expect(mascararUrl("https://api.fechadin.com.br/web/clientes/42")).toBe(
            "https://api.fechadin.com.br/web/clientes/:id",
        );
    });

    it("devolve vazio para endereço inválido", () => {
        expect(mascararUrl("não é url")).toBe("");
    });
});
