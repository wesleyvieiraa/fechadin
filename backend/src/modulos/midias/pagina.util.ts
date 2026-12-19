import { parse } from "node-html-parser";

const ELEMENTOS_SEM_TEXTO = "script, style, noscript, template, svg, nav, header, footer, iframe, form";
const LIMITE_DADOS_PRODUTO = 5000;

export type ConteudoPagina = {
    texto: string;
    /** Endereço completo da imagem principal. */
    imagem_url: string | null;
};

const montarUrlAbsoluta = (endereco: string | undefined, base: string): string | null => {
    return endereco && URL.canParse(endereco, base) ? new URL(endereco, base).href : null;
};

/** Título, descrição, dados estruturados de produto e o texto visível da página, com a imagem principal. */
export const lerHtml = (html: string, url: string): ConteudoPagina => {
    const documento = parse(html);
    const buscarMeta = (nome: string) => {
        return documento.querySelector(`meta[property="${nome}"], meta[name="${nome}"]`)?.getAttribute("content");
    };
    const produtos = documento
        .querySelectorAll('script[type="application/ld+json"]')
        .map((elemento) => elemento.textContent.trim())
        .filter((dados) => dados.includes("Product"))
        .join("\n")
        .slice(0, LIMITE_DADOS_PRODUTO);
    const titulo = buscarMeta("og:title") ?? documento.querySelector("title")?.textContent;
    const preco = buscarMeta("product:price:amount") ?? buscarMeta("og:price:amount");
    const descricao = buscarMeta("og:description") ?? buscarMeta("description");
    const imagem = buscarMeta("og:image") ?? buscarMeta("twitter:image");

    for (const elemento of documento.querySelectorAll(ELEMENTOS_SEM_TEXTO)) {
        elemento.remove();
    }

    const corpo = (documento.querySelector("main") ?? documento.querySelector("body") ?? documento).structuredText;

    return {
        texto: [titulo, preco && `Preço: ${preco}`, descricao, produtos, corpo]
            .filter(Boolean)
            .map((parte) => parte!.trim())
            .join("\n"),
        imagem_url: montarUrlAbsoluta(imagem, url),
    };
};
