import { describe, expect, it } from "vitest";

import { validarAnexos } from "./AjudaUtils";

const PNG = { type: "image/png", size: 1000 };

describe("validarAnexos", () => {
    it("aceita até três imagens, contando as que já estão no formulário", () => {
        expect(validarAnexos([PNG, PNG, PNG], 0)).toBeNull();
        expect(validarAnexos([PNG], 3)).toContain("até 3");
    });

    it("recusa outro formato e imagem grande", () => {
        expect(validarAnexos([PNG, { type: "application/pdf", size: 10 }], 0)).toContain("PNG, JPG ou WebP");
        expect(validarAnexos([{ ...PNG, size: 5 * 1024 * 1024 }], 0)).toBeNull();
        expect(validarAnexos([{ ...PNG, size: 5 * 1024 * 1024 + 1 }], 0)).toContain("5 MB");
    });
});
