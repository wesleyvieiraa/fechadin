import { readFile } from "node:fs/promises";

import type { ProvedorArmazenamento } from "./armazenamento";

/** Arquivos guardados neste processo, para os testes conferirem. */
export const arquivosEnviados = new Map<string, Buffer>();

export const provedorFalso: ProvedorArmazenamento = {
    enviar: async (chave, conteudo) => {
        arquivosEnviados.set(chave, conteudo);
    },
    enviarArquivo: async (chave, caminho) => {
        arquivosEnviados.set(chave, await readFile(caminho));
    },
    ler: async (chave) => {
        const conteudo = arquivosEnviados.get(chave);

        if (!conteudo) {
            throw new Error("Arquivo não encontrado.");
        }

        return conteudo;
    },
    remover: async (chave) => {
        arquivosEnviados.delete(chave);
    },
    listar: async (prefixo) => [...arquivosEnviados.keys()].filter((chave) => chave.startsWith(prefixo)),
    assinarUrl: async (chave) => `https://arquivos.test/${chave}`,
};
