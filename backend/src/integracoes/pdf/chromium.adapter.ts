import { type Browser, chromium } from "playwright-core";

import { env } from "../../config/env";
import type { ProvedorPdf } from "./pdf";

const TEMPO_MAXIMO_MS = 30_000;

let navegadorAberto: Promise<Browser> | undefined;

/** Abre o navegador na primeira conversão e o reaproveita; se ele cair ou não abrir, a próxima chamada tenta de novo. */
const obterNavegador = (): Promise<Browser> => {
    if (!navegadorAberto) {
        const executavel = env.CHROMIUM_CAMINHO ? { executablePath: env.CHROMIUM_CAMINHO } : { channel: "chrome" };

        navegadorAberto = chromium.launch(executavel).then(
            (navegador) => {
                navegador.on("disconnected", () => (navegadorAberto = undefined));

                return navegador;
            },
            (erro: unknown) => {
                navegadorAberto = undefined;

                throw erro;
            },
        );
    }

    return navegadorAberto;
};

export const provedorChromium: ProvedorPdf = {
    converter: async (html) => {
        const navegador = await obterNavegador();
        const contexto = await navegador.newContext({ javaScriptEnabled: false, offline: true });

        try {
            const pagina = await contexto.newPage();

            pagina.setDefaultTimeout(TEMPO_MAXIMO_MS);
            await pagina.route(/^(?!data:)/, (rota) => rota.abort());
            await pagina.setContent(html, { waitUntil: "load" });

            return await pagina.pdf({ preferCSSPageSize: true, printBackground: true });
        } finally {
            await contexto.close();
        }
    },
    encerrar: async () => {
        await (await navegadorAberto)?.close();
    },
};
