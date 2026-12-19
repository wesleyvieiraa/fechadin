import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const TEMPO_LIMITE_MS = 60_000;
const LIMITE_SAIDA_BYTES = 20 * 1024 * 1024;

const executarArquivo = promisify(execFile);

/** Roda o programa sem passar por um shell e devolve o que ele escreveu na saída. */
export const executarPrograma = async (programa: string, argumentos: string[]): Promise<string> => {
    const { stdout } = await executarArquivo(programa, argumentos, {
        timeout: TEMPO_LIMITE_MS,
        maxBuffer: LIMITE_SAIDA_BYTES,
        windowsHide: true,
    });

    return stdout;
};

/** Grava o conteúdo numa pasta temporária, chama `usar` com a pasta e o caminho, e apaga tudo no fim. */
export const comArquivoTemporario = async <Resultado>(
    conteudo: Buffer,
    usar: (caminho: string, pasta: string) => Promise<Resultado>,
): Promise<Resultado> => {
    const pasta = await mkdtemp(join(tmpdir(), "fechadin-"));

    try {
        const caminho = join(pasta, "entrada");

        await writeFile(caminho, conteudo);

        return await usar(caminho, pasta);
    } finally {
        await rm(pasta, { recursive: true, force: true });
    }
};
