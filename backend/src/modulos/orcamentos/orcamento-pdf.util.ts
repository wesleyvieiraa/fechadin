import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

import {
    type AparenciaOrcamento,
    type ConteudoOrcamento,
    type FonteTemplate,
    FormatoPdf,
    LayoutTemplate,
} from "@fechadin/shared";
import { FAMILIAS_FONTE, TemplateOrcamento } from "@fechadin/templates-orcamento";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { db } from "../../db/conexao";
import { orcamentos, orcamentoVersoes } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { provedorPdf } from "../../integracoes/pdf/pdf.fabrica";
import * as TemplateUtil from "../templates/template.util";
import * as OrcamentoArquivoUtil from "./orcamento-arquivo.util";

const PESOS_FONTE = [400, 500, 600, 700];

const PACOTES_FONTE: Record<FonteTemplate, string> = {
    moderna: "barlow",
    classica: "lora",
    forte: "bricolage-grotesque",
};

const resolver = createRequire(import.meta.url);

const carregarFonte = async (fonte: FonteTemplate): Promise<string> => {
    const pacote = PACOTES_FONTE[fonte];
    const regras = await Promise.all(
        PESOS_FONTE.map(async (peso) => {
            const caminho = resolver.resolve(`@fontsource/${pacote}/files/${pacote}-latin-${peso}-normal.woff2`);
            const conteudo = await readFile(caminho, "base64");

            return `@font-face{font-family:"${FAMILIAS_FONTE[fonte]}";font-weight:${peso};src:url(data:font/woff2;base64,${conteudo}) format("woff2")}`;
        }),
    );

    return regras.join("");
};

const fontesCarregadas = new Map<FonteTemplate, Promise<string>>();

/** Lê os arquivos de cada fonte uma vez só. */
const buscarFonte = (fonte: FonteTemplate): Promise<string> => {
    const carregada = fontesCarregadas.get(fonte) ?? carregarFonte(fonte);

    fontesCarregadas.set(fonte, carregada);

    return carregada;
};

type PaginaOrcamento = {
    conteudo: ConteudoOrcamento;
    aparencia: AparenciaOrcamento;
    comMarcaDagua: boolean;
    imagens?: Record<number, string>;
};

/** Página HTML autocontida, com a fonte embutida. */
export const montarHtml = async (pagina: PaginaOrcamento, formato: FormatoPdf): Promise<string> => {
    const corpo = renderToStaticMarkup(createElement(TemplateOrcamento, { ...pagina, formato }));

    return [
        '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>',
        await buscarFonte(pagina.aparencia.fonte),
        `body{margin:0}</style></head><body>${corpo}</body></html>`,
    ].join("");
};

/**
 * Gera e guarda os PDFs da versão, sem refazer o que já existe, e devolve de qual orçamento ele é;
 * `undefined` quando a versão não é da empresa.
 */
export const renderizar = async (empresaId: string, orcamentoVersaoId: string) => {
    const [versao] = await db
        .select({
            orcamento_id: orcamentoVersoes.orcamento_id,
            numero: orcamentoVersoes.numero,
            conteudo: orcamentoVersoes.conteudo,
            pdf_chave: orcamentoVersoes.pdf_chave,
        })
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(and(eq(orcamentoVersoes.id, orcamentoVersaoId), eq(orcamentos.empresa_id, empresaId)));

    if (!versao) {
        return undefined;
    }

    const identificacao = { orcamento_id: versao.orcamento_id, versao: versao.numero };

    if (versao.pdf_chave) {
        return identificacao;
    }

    const { logo_chave, com_marca_dagua: comMarcaDagua, ...template } = await TemplateUtil.buscarVigente(empresaId);
    const logo = logo_chave ? await ArmazenamentoUtil.ler(logo_chave) : null;
    const aparencia = { ...template, logo_url: logo && `data:image/png;base64,${logo.toString("base64")}` };
    const imagens =
        aparencia.layout === LayoutTemplate.CATALOGO
            ? await OrcamentoArquivoUtil.carregar(orcamentoVersaoId)
            : undefined;
    const pagina = { conteudo: versao.conteudo, aparencia, comMarcaDagua, imagens };

    const gerar = async (formato: FormatoPdf): Promise<string> => {
        const pdf = await provedorPdf.converter(await montarHtml(pagina, formato));

        return ArmazenamentoUtil.enviarPdfOrcamento(empresaId, versao.orcamento_id, versao.numero, formato, pdf);
    };

    // Um de cada vez, para cada job manter uma página só aberta no Chromium.
    const chaveA4 = await gerar(FormatoPdf.A4);
    const chaveCelular = await gerar(FormatoPdf.CELULAR);

    await db
        .update(orcamentoVersoes)
        .set({ pdf_chave: chaveA4, pdf_celular_chave: chaveCelular })
        .where(eq(orcamentoVersoes.id, orcamentoVersaoId));

    return identificacao;
};
