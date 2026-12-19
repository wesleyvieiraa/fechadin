import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { unzipSync } from "fflate";
import { parse } from "node-html-parser";

import { comArquivoTemporario, executarPrograma } from "../../utils/processos";

const MAXIMO_PAGINAS_TEXTO = 20;
const MAXIMO_PAGINAS_IMAGEM = 5;
const MAXIMO_IMAGENS = 20;
/** Com menos texto que isto, o PDF é tratado como escaneado. */
const MINIMO_TEXTO_PDF = 80;
const LIMITE_ARQUIVO_INTERNO_BYTES = 15 * 1024 * 1024;

const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type ConteudoDocumento = {
    texto: string;
    /** Fotos que estavam dentro do arquivo. */
    imagens: Buffer[];
    /** Páginas inteiras como imagem, só quando o arquivo não tem texto. */
    paginas: Buffer[];
};

export type TipoConteudo = "pdf" | "docx" | "texto" | "html" | "imagem" | "desconhecido";

/** Os primeiros bytes valem mais que o tipo declarado, que quem envia pode errar. */
export const identificar = (conteudo: Buffer, mime: string): TipoConteudo => {
    if (conteudo.subarray(0, 1024).includes("%PDF-")) {
        return "pdf";
    }

    if (conteudo.subarray(0, 2).toString("latin1") === "PK") {
        return mime === MIME_DOCX || conteudo.includes("word/document.xml") ? "docx" : "desconhecido";
    }

    if (mime.startsWith("image/") && mime !== "image/svg+xml") {
        return "imagem";
    }

    if (mime === "text/html" || mime === "application/xhtml+xml") {
        return "html";
    }

    return mime === "text/plain" || mime === "text/csv" ? "texto" : "desconhecido";
};

/** Lê os arquivos da pasta com o prefixo, em ordem de nome. */
const lerGerados = async (pasta: string, prefixo: string, maximo: number): Promise<Buffer[]> => {
    const nomes = (await readdir(pasta)).filter((nome) => nome.startsWith(prefixo)).sort();

    return Promise.all(nomes.slice(0, maximo).map((nome) => readFile(join(pasta, nome))));
};

/** Lança erro com arquivo corrompido ou protegido por senha. */
export const lerPdf = (conteudo: Buffer): Promise<ConteudoDocumento> => {
    return comArquivoTemporario(conteudo, async (caminho, pasta) => {
        const ultimaPagina = String(MAXIMO_PAGINAS_TEXTO);
        const texto = await executarPrograma("pdftotext", [
            "-layout",
            "-enc",
            "UTF-8",
            "-l",
            ultimaPagina,
            caminho,
            "-",
        ]);

        if (texto.trim().length < MINIMO_TEXTO_PDF) {
            const destino = join(pasta, "pagina");

            await executarPrograma("pdftoppm", [
                "-jpeg",
                "-r",
                "110",
                "-l",
                String(MAXIMO_PAGINAS_IMAGEM),
                caminho,
                destino,
            ]);

            return { texto, imagens: [], paginas: await lerGerados(pasta, "pagina", MAXIMO_PAGINAS_IMAGEM) };
        }

        await executarPrograma("pdfimages", ["-png", "-l", ultimaPagina, caminho, join(pasta, "foto")]);

        return { texto, imagens: await lerGerados(pasta, "foto", MAXIMO_IMAGENS), paginas: [] };
    });
};

/** Um parágrafo ou linha de tabela por linha, com as células separadas por tabulação. */
const extrairTextoXml = (xml: string): string => {
    const marcado = xml
        .replace(/<w:tab\b[^>]*\/>|<\/w:tc>/g, "\t")
        .replace(/<w:br\b[^>]*\/>|<\/w:p>/g, "\n")
        .replace(/\n\t/g, "\t")
        .replace(/<[^>]+>/g, "");

    return parse(marcado).text;
};

/** Lança erro quando o arquivo não é um DOCX de verdade. */
export const lerDocx = (conteudo: Buffer): ConteudoDocumento => {
    let imagens = 0;
    const arquivos = unzipSync(new Uint8Array(conteudo), {
        filter: ({ name, originalSize }) => {
            if (originalSize > LIMITE_ARQUIVO_INTERNO_BYTES) {
                return false;
            }

            if (/^word\/media\/.+\.(png|jpe?g|webp|gif|tiff?)$/i.test(name)) {
                imagens += 1;

                return imagens <= MAXIMO_IMAGENS;
            }

            return name === "word/document.xml";
        },
    });
    const { "word/document.xml": documento, ...fotos } = arquivos;

    if (!documento) {
        throw new Error("DOCX sem conteúdo.");
    }

    return {
        texto: extrairTextoXml(Buffer.from(documento).toString("utf8")),
        imagens: Object.values(fotos).map((foto) => Buffer.from(foto)),
        paginas: [],
    };
};
