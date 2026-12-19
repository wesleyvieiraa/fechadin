import { Zip, ZipDeflate, ZipPassThrough } from "fflate";

export type ArquivoZip = { nome: string; conteudo: Uint8Array };

/** PDF e imagem já são comprimidos: só o texto vale o processamento. */
const criarEntrada = (nome: string) => (nome.endsWith(".json") ? new ZipDeflate(nome) : new ZipPassThrough(nome));

/** Monta o ZIP aos pedaços, com um arquivo por vez na memória. */
export async function* gerarZip(arquivos: AsyncIterable<ArquivoZip>): AsyncGenerator<Uint8Array> {
    let pedacos: Uint8Array[] = [];

    const zip = new Zip((erro, pedaco) => {
        if (erro) {
            throw erro;
        }

        pedacos.push(pedaco);
    });

    const retirarPedacos = (): Uint8Array[] => {
        const prontos = pedacos;

        pedacos = [];

        return prontos;
    };

    for await (const { nome, conteudo } of arquivos) {
        const entrada = criarEntrada(nome);

        zip.add(entrada);
        entrada.push(conteudo, true);

        yield* retirarPedacos();
    }

    zip.end();

    yield* retirarPedacos();
}
