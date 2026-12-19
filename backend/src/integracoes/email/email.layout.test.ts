import { describe, expect, it } from "vitest";

import { montarCorpo } from "./email.layout";

describe("montarCorpo", () => {
    it("escapa o conteúdo no HTML e mantém o texto puro", () => {
        const { html, texto } = montarCorpo({ titulo: "Oi, <b>João</b>", paragrafos: ["Fim."], destaque: "123456" });

        expect(html).toContain("Oi, &lt;b&gt;João&lt;/b&gt;");
        expect(html).not.toContain("<b>João</b>");
        expect(texto).toBe("Oi, <b>João</b>\n\n123456\n\nFim.");
    });
});
