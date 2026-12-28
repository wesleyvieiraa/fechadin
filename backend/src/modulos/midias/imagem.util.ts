import sharp from "sharp";

const LADO_MAXIMO_PX = 1600;
const LADO_LEITURA_PX = 2048;
const LADO_MINIMO_PX = 200;
const QUALIDADE_JPEG = 82;
const DISTANCIA_MAXIMA_REPETIDA = 5;

export type ImagemTratada = {
    /** JPEG reduzido, sem EXIF nem localização. */
    conteudo: Buffer;
    /** A mesma imagem em PNG quando o fundo é transparente; `null` nas outras. */
    transparente: Buffer | null;
    /** Impressão visual de 64 bits em hexadecimal: imagens parecidas têm impressões próximas. */
    hash: string;
    /** Algum lado tem menos de 200 px. */
    pequena: boolean;
};

/** Compara o brilho de cada ponto com o do vizinho numa miniatura de 9x8. */
const calcularHash = async (conteudo: Buffer): Promise<string> => {
    const pontos = await sharp(conteudo).greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
    let bits = "";

    for (let i = 0; i < pontos.length; i++) {
        if (i % 9 < 8) {
            bits += pontos[i]! > pontos[i + 1]! ? "1" : "0";
        }
    }

    return BigInt(`0b${bits}`).toString(16).padStart(16, "0");
};

const guardarTransparencia = async (original: Buffer): Promise<Buffer | null> => {
    const { hasAlpha } = await sharp(original).metadata();

    if (!hasAlpha || (await sharp(original).stats()).isOpaque) {
        return null;
    }

    return sharp(original)
        .rotate()
        .resize(LADO_MAXIMO_PX, LADO_MAXIMO_PX, { fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
};

/** Lança erro quando o conteúdo não é uma imagem que dê para ler. */
export const tratar = async (original: Buffer): Promise<ImagemTratada> => {
    const { width, height } = await sharp(original).metadata();
    const conteudo = await sharp(original)
        .rotate()
        .resize(LADO_MAXIMO_PX, LADO_MAXIMO_PX, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: QUALIDADE_JPEG })
        .toBuffer();

    return {
        conteudo,
        transparente: await guardarTransparencia(original),
        hash: await calcularHash(conteudo),
        pequena: Math.min(width, height) < LADO_MINIMO_PX,
    };
};

/** JPEG para a IA ler texto miúdo: maior que o de `tratar` e sem EXIF. Lança erro quando não é uma imagem. */
export const prepararLeitura = (original: Buffer): Promise<Buffer> => {
    return sharp(original)
        .rotate()
        .resize(LADO_LEITURA_PX, LADO_LEITURA_PX, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: QUALIDADE_JPEG })
        .toBuffer();
};

export const saoParecidas = (primeiroHash: string, segundoHash: string): boolean => {
    const diferentes = (BigInt(`0x${primeiroHash}`) ^ BigInt(`0x${segundoHash}`)).toString(2).replaceAll("0", "");

    return diferentes.length <= DISTANCIA_MAXIMA_REPETIDA;
};
