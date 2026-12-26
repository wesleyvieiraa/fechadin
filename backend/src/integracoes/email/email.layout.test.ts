import { describe, expect, it } from "vitest";

import { montarCorpo } from "./email.layout";

const CONTEUDO = { previa: "Prévia", titulo: "Oi, <b>João</b>", paragrafos: ["Fim."] };

describe("montarCorpo", () => {
    it("escapa todo o conteúdo no HTML e mantém o texto puro", () => {
        const { html, texto } = montarCorpo({
            previa: "<i>prévia</i>",
            titulo: "Oi, <b>João</b>",
            paragrafos: ["<i>parágrafo</i>"],
            codigo: "123456",
            detalhes: [{ rotulo: "<i>rótulo</i>", valor: "<i>linha 1</i>\nlinha 2" }],
            botao: { texto: "<i>Abrir</i>", url: 'https://exemplo.test/?a="1"&b=2' },
            observacao: "<i>observação</i>",
        });

        expect(html).toContain("Oi, &lt;b&gt;João&lt;/b&gt;");
        expect(html).not.toMatch(/<b>|<i>/);
        expect(html).toContain("&lt;/i&gt;<br>linha 2");
        expect(html).toContain('href="https://exemplo.test/?a=&quot;1&quot;&amp;b=2"');
        expect(texto).toContain(
            [
                "Oi, <b>João</b>",
                "<i>parágrafo</i>",
                "123456",
                "<i>rótulo</i>: <i>linha 1</i>\nlinha 2",
                '<i>Abrir</i>: https://exemplo.test/?a="1"&b=2',
                "<i>observação</i>",
            ].join("\n\n"),
        );
    });

    it("deixa de fora os blocos que o e-mail não usa", () => {
        const { html, texto } = montarCorpo(CONTEUDO);

        expect(html).not.toMatch(/class="botao"|dashed|undefined/);
        expect(texto).not.toContain("undefined");
    });

    it("entrega a imagem que o HTML referencia", () => {
        const { html, imagens } = montarCorpo(CONTEUDO);

        expect(imagens).toHaveLength(1);
        expect(html).toContain(`src="cid:${imagens[0]!.cid}"`);
    });
});
