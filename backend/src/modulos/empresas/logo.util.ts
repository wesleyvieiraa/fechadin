import sharp from "sharp";

import { ErroApi } from "../../utils/erros";

const LADO_MAXIMO = 800;
const MAXIMO_PIXELS = 50_000_000;
const LADO_AMOSTRA = 64;
const SATURACAO_MINIMA = 0.25;
const FAIXAS_MATIZ = 24;
const OPACIDADE_MINIMA = 128;

type Pixel = { vermelho: number; verde: number; azul: number };

/** Faixa do matiz na roda de cores; `undefined` para tons quase pretos, brancos ou cinzas. */
const calcularFaixaMatiz = ({ vermelho, verde, azul }: Pixel): number | undefined => {
    const maior = Math.max(vermelho, verde, azul);
    const diferenca = maior - Math.min(vermelho, verde, azul);

    if (maior < 40 || diferenca / maior < SATURACAO_MINIMA) {
        return undefined;
    }

    const setor =
        maior === vermelho
            ? ((verde - azul) / diferenca + 6) % 6
            : maior === verde
              ? (azul - vermelho) / diferenca + 2
              : (vermelho - verde) / diferenca + 4;

    return Math.floor((setor / 6) * FAIXAS_MATIZ) % FAIXAS_MATIZ;
};

const calcularMedia = (pixels: Pixel[]): string => {
    const canais = (["vermelho", "verde", "azul"] as const).map((canal) => {
        const soma = pixels.reduce((total, pixel) => total + pixel[canal], 0);

        return Math.round(soma / pixels.length)
            .toString(16)
            .padStart(2, "0");
    });

    return `#${canais.join("")}`;
};

/** Média da faixa de matiz mais presente, em `#rrggbb`; `null` quando a imagem não tem cor. */
export const extrairCor = async (imagem: Buffer): Promise<string | null> => {
    const { data: canais } = await sharp(imagem)
        .resize(LADO_AMOSTRA, LADO_AMOSTRA, { fit: "inside" })
        .toColourspace("srgb")
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    const faixas = new Map<number, Pixel[]>();

    for (let i = 0; i < canais.length; i += 4) {
        const pixel = { vermelho: canais[i]!, verde: canais[i + 1]!, azul: canais[i + 2]! };
        const faixa = canais[i + 3]! < OPACIDADE_MINIMA ? undefined : calcularFaixaMatiz(pixel);

        if (faixa !== undefined) {
            faixas.set(faixa, [...(faixas.get(faixa) ?? []), pixel]);
        }
    }

    const [maiorFaixa] = [...faixas.values()].sort((anterior, proxima) => proxima.length - anterior.length);

    return maiorFaixa ? calcularMedia(maiorFaixa) : null;
};

/**
 * Corrige a rotação, recorta a margem lisa em volta, reduz e converte para PNG sem metadados.
 * Lança 422 quando o conteúdo não é uma imagem PNG, JPG ou WebP, seja qual for o tipo declarado.
 */
export const preparar = async (arquivo: Buffer): Promise<Buffer> => {
    try {
        const imagem = sharp(arquivo, { limitInputPixels: MAXIMO_PIXELS });
        const { format } = await imagem.metadata();

        if (!["png", "jpeg", "webp"].includes(format)) {
            throw new Error("Formato de imagem não aceito.");
        }

        const girada = await imagem.rotate().toBuffer();

        return await sharp(girada)
            .trim()
            .resize(LADO_MAXIMO, LADO_MAXIMO, { fit: "inside", withoutEnlargement: true })
            .png()
            .toBuffer();
    } catch {
        throw new ErroApi(422, "Não deu para abrir essa imagem. Envie um arquivo PNG, JPG ou WebP.");
    }
};
