import { TipoBlocoPost } from "./enums/blog";
import type { BlocoPost } from "./esquemas/blog";

const PALAVRAS_POR_MINUTO = 200;
const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;
const CAMINHO_INTERNO = /^\/(?:[a-z0-9-]+\/)*$/;

/** Trecho de texto do post; com `caminho`, é um link para uma página do site. */
export type TrechoPost = { texto: string; caminho: string | null };

/** Caminho do próprio site, com as duas barras: "/blog/meu-post/". */
export const ehCaminhoInterno = (caminho: string): boolean => CAMINHO_INTERNO.test(caminho);

export const montarCaminhoPost = (endereco: string): string => `/blog/${endereco}/`;

/** Separa os links escritos como `[texto](/caminho/)`; link para fora do site sai como texto comum. */
export const separarTrechos = (texto: string): TrechoPost[] => {
    const trechos: TrechoPost[] = [];
    let posicao = 0;

    for (const achado of texto.matchAll(LINK)) {
        const [completo, rotulo = "", caminho = ""] = achado;

        if (achado.index > posicao) {
            trechos.push({ texto: texto.slice(posicao, achado.index), caminho: null });
        }

        trechos.push({ texto: rotulo, caminho: ehCaminhoInterno(caminho) ? caminho : null });
        posicao = achado.index + completo.length;
    }

    if (posicao < texto.length) {
        trechos.push({ texto: texto.slice(posicao), caminho: null });
    }

    return trechos;
};

export const listarTextosBloco = (bloco: BlocoPost): string[] => {
    return bloco.tipo === TipoBlocoPost.LISTA || bloco.tipo === TipoBlocoPost.PASSOS ? bloco.itens : [bloco.texto];
};

/** Destinos dos links do post, sem repetir, inclusive os que apontam para fora do site. */
export const listarLinks = (blocos: BlocoPost[]): string[] => {
    const destinos = blocos
        .flatMap(listarTextosBloco)
        .flatMap((texto) => [...texto.matchAll(LINK)].map(([, , caminho = ""]) => caminho));

    return [...new Set(destinos)];
};

/** Tira o link e deixa o texto dele quando `aceitar` recusa o destino. */
export const filtrarLinks = (texto: string, aceitar: (caminho: string) => boolean): string => {
    return texto.replace(LINK, (completo, rotulo: string, caminho: string) => (aceitar(caminho) ? completo : rotulo));
};

/** Minutos de leitura, no mínimo 1. */
export const calcularMinutosLeitura = (blocos: BlocoPost[]): number => {
    const palavras = blocos
        .flatMap(listarTextosBloco)
        .flatMap((texto) => separarTrechos(texto).map((trecho) => trecho.texto))
        .join(" ")
        .split(/\s+/)
        .filter(Boolean).length;

    return Math.max(1, Math.ceil(palavras / PALAVRAS_POR_MINUTO));
};

/** "Orçamento de Pintura!" → "orcamento-de-pintura", com até 80 caracteres e sem cortar palavra. */
export const gerarEndereco = (texto: string): string => {
    const partes = texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    let endereco = "";

    for (const parte of partes) {
        const proximo = endereco ? `${endereco}-${parte}` : parte.slice(0, 80);

        if (proximo.length > 80) {
            break;
        }

        endereco = proximo;
    }

    return endereco;
};
