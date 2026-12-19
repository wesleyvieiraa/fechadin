import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";

import { env } from "../../config/env";
import { conferirHmac, gerarHmac } from "../../utils/seguranca";
import { type ProvedorArmazenamento, VALIDADE_URL_SEGUNDOS } from "./armazenamento";

const PASTA_ARQUIVOS = resolve("arquivos-locais");

/** Lança erro quando a chave aponta para fora da pasta de arquivos. */
const montarCaminho = (chave: string): string => {
    const caminho = resolve(PASTA_ARQUIVOS, chave);

    if (!caminho.startsWith(`${PASTA_ARQUIVOS}${sep}`)) {
        throw new Error("Chave de arquivo inválida.");
    }

    return caminho;
};

const montarTextoAssinado = (chave: string, expiraEm: number) => `arquivo:${chave}:${expiraEm}`;

/** Grava no disco, fora do git, e assina uma URL da própria API que imita a do S3. */
export const provedorLocal: ProvedorArmazenamento = {
    enviar: async (chave, conteudo) => {
        const caminho = montarCaminho(chave);

        await mkdir(dirname(caminho), { recursive: true });
        await writeFile(caminho, conteudo);
    },
    enviarArquivo: async (chave, caminhoOrigem) => {
        const caminho = montarCaminho(chave);
        const caminhoParcial = `${caminho}.parcial`;

        // Copia com outro nome e renomeia: uma cópia interrompida nunca fica com o nome final.
        await mkdir(dirname(caminho), { recursive: true });
        await copyFile(caminhoOrigem, caminhoParcial);
        await rename(caminhoParcial, caminho);
    },
    ler: async (chave) => readFile(montarCaminho(chave)),
    remover: (chave) => rm(montarCaminho(chave), { force: true }),
    listar: async (prefixo) => {
        const caminho = montarCaminho(prefixo);

        if (!existsSync(caminho)) {
            return [];
        }

        const entradas = await readdir(caminho, { recursive: true, withFileTypes: true });

        return entradas
            .filter((entrada) => entrada.isFile())
            .map(({ parentPath, name }) => relative(PASTA_ARQUIVOS, resolve(parentPath, name)).replaceAll(sep, "/"));
    },
    assinarUrl: async (chave) => {
        const expiraEm = Date.now() + VALIDADE_URL_SEGUNDOS * 1000;
        const assinatura = gerarHmac(montarTextoAssinado(chave, expiraEm));

        return `${env.API_URL ?? `http://localhost:${env.API_PORT}`}/arquivos-locais/${chave}?expira_em=${expiraEm}&assinatura=${assinatura}`;
    },
};

/** Conteúdo do arquivo; `undefined` com assinatura errada, prazo vencido ou arquivo inexistente. */
export const lerComAssinatura = async (chave: string, expiraEm: number, assinatura: string) => {
    if (expiraEm < Date.now() || !conferirHmac(montarTextoAssinado(chave, expiraEm), assinatura)) {
        return undefined;
    }

    return readFile(montarCaminho(chave)).catch(() => undefined);
};
