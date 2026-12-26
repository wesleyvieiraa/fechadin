import type { ProvedorPdf } from "./pdf";

/** HTML recebido neste processo, para os testes conferirem. */
export const paginasConvertidas: string[] = [];

export const provedorFalso: ProvedorPdf = {
    converter: async (html) => {
        paginasConvertidas.push(html);

        return Buffer.from(`%PDF-falso ${html}`);
    },
    encerrar: async () => undefined,
};
