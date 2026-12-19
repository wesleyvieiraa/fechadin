import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { comArquivoTemporario, executarPrograma } from "../../utils/processos";

const DURACAO_MAXIMA_SEGUNDOS = 15 * 60;

/** MP3 mono e leve, cortado em 15 minutos, e a duração em segundos. Lança erro quando o arquivo não tem som. */
export const converter = (original: Buffer): Promise<{ conteudo: Buffer; segundos: number }> => {
    return comArquivoTemporario(original, async (caminho, pasta) => {
        const destino = join(pasta, "audio.mp3");
        const opcoes = ["-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", "-t", String(DURACAO_MAXIMA_SEGUNDOS)];

        await executarPrograma("ffmpeg", ["-nostdin", "-loglevel", "error", "-i", caminho, ...opcoes, destino]);

        const duracao = await executarPrograma("ffprobe", [
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=nw=1:nk=1",
            destino,
        ]);

        return { conteudo: await readFile(destino), segundos: Number(duracao) || 0 };
    });
};
