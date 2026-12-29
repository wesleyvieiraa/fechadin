import { NOME_PRODUTO } from "@fechadin/shared";
import type { Metadata } from "next";

import { RESPONSAVEL } from "../conteudo/responsavel";
import { URL_SITE } from "./constantes";

type DadosPagina = {
    titulo: string;
    descricao: string;
    /** Caminho com a barra final, igual ao `trailingSlash` da exportação: "/precos/". */
    caminho: string;
    indexar?: boolean;
    tipo?: "website" | "article";
    publicadoEm?: string;
};

/** Imagem padrão do Open Graph e do WhatsApp, em `public/`. */
export const IMAGEM_COMPARTILHAMENTO = { url: "/compartilhar.png", width: 1200, height: 630, alt: NOME_PRODUTO };

/** Metadados de uma página: título, descrição, canonical e Open Graph com o mesmo texto. */
export const montarMetadata = ({
    titulo,
    descricao,
    caminho,
    indexar = true,
    tipo = "website",
    publicadoEm,
}: DadosPagina): Metadata => ({
    title: titulo,
    description: descricao,
    alternates: { canonical: caminho },
    robots: indexar ? undefined : { index: false, follow: true },
    openGraph: {
        title: titulo,
        description: descricao,
        url: caminho,
        siteName: NOME_PRODUTO,
        locale: "pt_BR",
        type: tipo,
        images: [IMAGEM_COMPARTILHAMENTO],
        ...(publicadoEm ? { publishedTime: publicadoEm } : {}),
    },
    twitter: { card: "summary_large_image", title: titulo, description: descricao },
});

export const montarUrl = (caminho: string) => `${URL_SITE}${caminho}`;

/** Organização do site, referenciada pelos outros blocos de dados estruturados. */
export const ORGANIZACAO = {
    "@type": "Organization",
    "@id": `${URL_SITE}/#empresa`,
    name: NOME_PRODUTO,
    legalName: RESPONSAVEL.nome,
    taxID: RESPONSAVEL.cnpj,
    url: URL_SITE,
    logo: `${URL_SITE}/logo.png`,
    slogan: "Orçou, FechaDin.",
};

export const APLICATIVO = {
    "@type": "SoftwareApplication",
    "@id": `${URL_SITE}/#aplicativo`,
    name: NOME_PRODUTO,
    url: URL_SITE,
    description:
        "Orçamento profissional em PDF a partir de texto, áudio, foto, PDF ou link mandados pelo WhatsApp, com link de aprovação para o cliente.",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Android, iOS",
    inLanguage: "pt-BR",
    publisher: { "@id": `${URL_SITE}/#empresa` },
    offers: { "@type": "Offer", price: "0", priceCurrency: "BRL", description: "Plano grátis" },
};

export const montarPerguntas = (perguntas: { pergunta: string; resposta: string }[]) => ({
    "@type": "FAQPage",
    mainEntity: perguntas.map(({ pergunta, resposta }) => ({
        "@type": "Question",
        name: pergunta,
        acceptedAnswer: { "@type": "Answer", text: resposta },
    })),
});

/** Trilha de navegação: início → ... → página atual. */
export const montarTrilha = (itens: { nome: string; caminho: string }[]) => ({
    "@type": "BreadcrumbList",
    itemListElement: [{ nome: "Início", caminho: "/" }, ...itens].map(({ nome, caminho }, posicao) => ({
        "@type": "ListItem",
        position: posicao + 1,
        name: nome,
        item: montarUrl(caminho),
    })),
});
