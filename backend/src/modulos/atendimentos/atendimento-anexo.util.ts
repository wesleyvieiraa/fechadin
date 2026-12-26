import sharp from "sharp";

import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { ErroApi } from "../../utils/erros";
import * as ImagemUtil from "../midias/imagem.util";

const MAXIMO_PIXELS = 50_000_000;
const FORMATOS_ACEITOS = ["png", "jpeg", "webp"];

/** Reduz e converte para JPEG sem metadados; lança 422 quando o conteúdo não é PNG, JPG ou WebP. */
const preparar = async (anexo: string): Promise<Buffer> => {
    const original = Buffer.from(anexo.slice(anexo.indexOf(",") + 1), "base64");

    try {
        const { format, width, height } = await sharp(original).metadata();

        if (!FORMATOS_ACEITOS.includes(format) || width * height > MAXIMO_PIXELS) {
            throw new Error("Imagem não aceita.");
        }

        return (await ImagemUtil.tratar(original)).conteudo;
    } catch {
        throw new ErroApi(422, "Não deu para abrir uma das imagens. Envie arquivos PNG, JPG ou WebP.");
    }
};

export const remover = async (chaves: string[]) => {
    await Promise.all(chaves.map(ArmazenamentoUtil.remover));
};

/** Confere todas as imagens antes de guardar a primeira; devolve as chaves. */
export const enviar = async (empresaId: string, anexos: string[]): Promise<string[]> => {
    const imagens: Buffer[] = [];

    for (const anexo of anexos) {
        imagens.push(await preparar(anexo));
    }

    const chaves: string[] = [];

    try {
        for (const imagem of imagens) {
            chaves.push(await ArmazenamentoUtil.enviarAnexoAtendimento(empresaId, imagem));
        }
    } catch (erro) {
        await remover(chaves);

        throw erro;
    }

    return chaves;
};
