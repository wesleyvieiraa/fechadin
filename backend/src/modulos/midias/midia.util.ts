import { StatusMidia, TipoMidia } from "@fechadin/shared";
import { and, eq, lt } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { db } from "../../db/conexao";
import { mensagens, midias } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import * as IaUtil from "../../integracoes/ia/ia.util";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import { baixarPagina } from "../../utils/baixar-pagina";
import * as AudioUtil from "./audio.util";
import * as DocumentoUtil from "./documento.util";
import * as ImagemUtil from "./imagem.util";
import * as PaginaUtil from "./pagina.util";

const DIAS_GUARDADA = 30;
const DIAS_MENSAGEM_GUARDADA = 90;
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;
const LIMITE_TEXTO = 30_000;
const LIMITE_ARQUIVO_BYTES = 25 * 1024 * 1024;
const LOTE_LIMPEZA = 500;

type Midia = typeof midias.$inferSelect;
type Resultado = Partial<
    Pick<Midia, "tipo" | "mime" | "chave" | "chave_transparente" | "hash" | "texto" | "tamanho_bytes">
>;

/** O conteúdo não pode ser lido, e tentar de novo não muda isso. */
export class ErroMidia extends Error {}

export const calcularExpiracao = (agora = new Date()): Date => {
    return new Date(agora.getTime() + DIAS_GUARDADA * MILISSEGUNDOS_POR_DIA);
};

/** Troca a falha do leitor, que é sempre do próprio arquivo, por `ErroMidia`. */
const lerArquivo = async <Conteudo>(ler: () => Conteudo | Promise<Conteudo>): Promise<Conteudo> => {
    try {
        return await ler();
    } catch {
        throw new ErroMidia("Arquivo ilegível.");
    }
};

/** Conteúdo do arquivo; o que só está no WhatsApp é baixado e guardado. */
const obterConteudo = async (midia: Midia): Promise<{ conteudo: Buffer; mime: string }> => {
    if (midia.chave) {
        return { conteudo: await ArmazenamentoUtil.ler(midia.chave), mime: midia.mime };
    }

    if (!midia.provedor_midia_id) {
        throw new ErroMidia("Mídia sem conteúdo.");
    }

    const { conteudo, mime } = await canalMensagem.baixarMidia(midia.provedor_midia_id);
    const chave = await ArmazenamentoUtil.enviarMidia(midia.empresa_id, midia.id, { conteudo, tipo: mime });

    await db.update(midias).set({ chave, mime, tamanho_bytes: conteudo.length }).where(eq(midias.id, midia.id));

    return { conteudo, mime };
};

/** Guarda o JPEG tratado no lugar do original, que pode ter a localização de quem tirou a foto. */
const guardarImagem = async (
    empresaId: string,
    midiaId: string,
    { conteudo, transparente, hash }: ImagemUtil.ImagemTratada,
) => {
    const mime = "image/jpeg";
    const chave = await ArmazenamentoUtil.enviarMidia(empresaId, midiaId, { conteudo, tipo: mime });

    const chaveTransparente =
        transparente &&
        (await ArmazenamentoUtil.enviarMidia(empresaId, `${midiaId}-transparente`, {
            conteudo: transparente,
            tipo: "image/png",
        }));

    return { chave, chave_transparente: chaveTransparente, mime, hash, tamanho_bytes: conteudo.length };
};

/** Cria uma mídia pronta para cada imagem tirada do arquivo; fotos ilegíveis, pequenas e repetidas ficam de fora. */
const guardarDerivadas = async (origem: Midia, tipo: TipoMidia, originais: Buffer[]) => {
    const hashes: string[] = [];

    for (const original of originais) {
        const imagem = await ImagemUtil.tratar(original).catch(() => null);
        const repetida = imagem && hashes.some((hash) => ImagemUtil.saoParecidas(hash, imagem.hash));

        if (!imagem || (tipo === TipoMidia.IMAGEM && (imagem.pequena || repetida))) {
            continue;
        }

        const id = uuidv7();

        hashes.push(imagem.hash);
        await db.insert(midias).values({
            id,
            empresa_id: origem.empresa_id,
            mensagem_id: origem.mensagem_id,
            midia_origem_id: origem.id,
            tipo,
            status: StatusMidia.PRONTA,
            expira_em: origem.expira_em,
            ...(await guardarImagem(origem.empresa_id, id, imagem)),
        });
    }
};

const removerArquivos = async ({ chave, chave_transparente }: Pick<Midia, "chave" | "chave_transparente">) => {
    for (const arquivo of [chave, chave_transparente]) {
        if (arquivo) {
            await ArmazenamentoUtil.remover(arquivo);
        }
    }
};

const removerDerivadas = async (midiaId: string) => {
    const removidas = await db.delete(midias).where(eq(midias.midia_origem_id, midiaId)).returning();

    await Promise.all(removidas.map(removerArquivos));
};

const extrairImagem = async (midia: Midia, conteudo: Buffer): Promise<Resultado> => {
    const imagem = await lerArquivo(() => ImagemUtil.tratar(conteudo));

    return { tipo: TipoMidia.IMAGEM, ...(await guardarImagem(midia.empresa_id, midia.id, imagem)) };
};

/** Arquivo enviado ou apontado por um link. */
const extrairArquivo = async (midia: Midia, conteudo: Buffer, mime: string, url?: string): Promise<Resultado> => {
    const tipo = DocumentoUtil.identificar(conteudo, mime);

    if (tipo === "imagem") {
        return extrairImagem(midia, conteudo);
    }

    if (tipo === "texto") {
        return { texto: conteudo.toString("utf8") };
    }

    if (tipo === "html" && url) {
        const { texto, imagem_url } = await lerArquivo(() => PaginaUtil.lerHtml(conteudo.toString("utf8"), url));
        const imagem = imagem_url && (await baixarPagina(imagem_url).catch(() => null));

        await guardarDerivadas(midia, TipoMidia.IMAGEM, imagem ? [imagem.conteudo] : []);

        return { texto };
    }

    if (tipo === "pdf" || tipo === "docx") {
        const documento = await lerArquivo<DocumentoUtil.ConteudoDocumento>(() =>
            tipo === "pdf" ? DocumentoUtil.lerPdf(conteudo) : DocumentoUtil.lerDocx(conteudo),
        );

        await guardarDerivadas(midia, TipoMidia.PAGINA, documento.paginas);
        await guardarDerivadas(midia, TipoMidia.IMAGEM, documento.imagens);

        return { texto: documento.texto };
    }

    throw new ErroMidia("Tipo de arquivo sem leitor.");
};

const extrairConteudo = async (midia: Midia): Promise<Resultado> => {
    if (midia.tipo === TipoMidia.LINK) {
        const pagina = await lerArquivo(() => baixarPagina(midia.url!));

        return extrairArquivo(midia, pagina.conteudo, pagina.mime, pagina.url);
    }

    const { conteudo, mime } = await obterConteudo(midia);

    if (conteudo.length > LIMITE_ARQUIVO_BYTES) {
        throw new ErroMidia("Arquivo grande demais.");
    }

    if (midia.tipo === TipoMidia.AUDIO) {
        const audio = await lerArquivo(() => AudioUtil.converter(conteudo));

        return {
            texto: await IaUtil.transcrever(audio.conteudo, audio.segundos, { empresa_id: midia.empresa_id }),
        };
    }

    return midia.tipo === TipoMidia.IMAGEM ? extrairImagem(midia, conteudo) : extrairArquivo(midia, conteudo, mime);
};

/** Texto corrido, sem linhas vazias repetidas nem caracteres que o banco recusa. */
const limparTexto = (texto: string): string => {
    return texto
        .replaceAll("\u0000", "")
        .replace(/[^\S\n]{3,}/g, "  ")
        .replace(/\n\s*\n+/g, "\n")
        .trim()
        .slice(0, LIMITE_TEXTO);
};

/**
 * Lê o conteúdo da mídia e a marca como pronta; arquivo ilegível vira falha definitiva. Repetir não refaz o
 * que já terminou. Lança erro no que vale tentar de novo.
 */
export const extrair = async (midiaId: string) => {
    const [midia] = await db.select().from(midias).where(eq(midias.id, midiaId));

    if (!midia || midia.status !== StatusMidia.PENDENTE) {
        return;
    }

    await removerDerivadas(midia.id);

    try {
        const { texto, ...resultado } = await extrairConteudo(midia);

        await db
            .update(midias)
            .set({ ...resultado, texto: texto ? limparTexto(texto) : null, status: StatusMidia.PRONTA })
            .where(eq(midias.id, midia.id));
    } catch (erro) {
        if (!(erro instanceof ErroMidia)) {
            throw erro;
        }

        await marcarFalha(midia.id);
    }
};

export const marcarFalha = async (midiaId: string) => {
    await db
        .update(midias)
        .set({ status: StatusMidia.FALHOU })
        .where(and(eq(midias.id, midiaId), eq(midias.status, StatusMidia.PENDENTE)));
};

/** Apaga, em todas as empresas, as mídias vencidas com os arquivos e as mensagens com mais de 90 dias. */
export const limpar = async (agora = new Date()) => {
    for (;;) {
        const vencidas = await db
            .select({ id: midias.id, chave: midias.chave, chave_transparente: midias.chave_transparente })
            .from(midias)
            .where(lt(midias.expira_em, agora))
            .limit(LOTE_LIMPEZA);

        if (vencidas.length === 0) {
            break;
        }

        for (const { id, ...arquivos } of vencidas) {
            await removerArquivos(arquivos);
            await db.delete(midias).where(eq(midias.id, id));
        }
    }

    await db
        .delete(mensagens)
        .where(lt(mensagens.criado_em, new Date(agora.getTime() - DIAS_MENSAGEM_GUARDADA * MILISSEGUNDOS_POR_DIA)));
};
