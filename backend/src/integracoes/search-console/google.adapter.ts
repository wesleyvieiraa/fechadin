import { createSign } from "node:crypto";

import { z } from "zod";

import { env } from "../../config/env";
import { ErroSearchConsole, type Periodo, type ProvedorBusca } from "./search-console";

const URL_TOKEN = "https://oauth2.googleapis.com/token";
const ESCOPO = "https://www.googleapis.com/auth/webmasters.readonly";
const TEMPO_LIMITE_MS = 20_000;
const VALIDADE_TOKEN_SEGUNDOS = 60 * 60;
const FOLGA_TOKEN_MS = 5 * 60 * 1000;
const MAXIMO_LINHAS = 25_000;
const MAXIMO_TERMOS = 500;

const esquemaToken = z.object({ access_token: z.string(), expires_in: z.number() });

const esquemaLinhas = z.object({
    rows: z
        .array(
            z.object({
                keys: z.array(z.string()),
                clicks: z.number(),
                impressions: z.number(),
                position: z.number(),
            }),
        )
        .default([]),
});

type Linha = z.infer<typeof esquemaLinhas>["rows"][number];

let tokenAcesso: { valor: string; expira_em: number } | null = null;

const chamar = async (url: string, opcoes: RequestInit, descricao: string): Promise<unknown> => {
    let resposta: Response;

    try {
        resposta = await fetch(url, { ...opcoes, method: "POST", signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
    } catch {
        throw new ErroSearchConsole(`Não foi possível falar com o Google (${descricao}).`);
    }

    if (!resposta.ok) {
        throw new ErroSearchConsole(`O Google recusou o pedido (${descricao}): erro ${resposta.status}`);
    }

    return resposta.json();
};

const codificar = (dados: object) => Buffer.from(JSON.stringify(dados)).toString("base64url");

/** JWT da conta de serviço, assinado com a chave privada dela. */
const assinarPedido = (agora: number) => {
    const corpo = `${codificar({ alg: "RS256", typ: "JWT" })}.${codificar({
        iss: env.SEARCH_CONSOLE_EMAIL,
        scope: ESCOPO,
        aud: URL_TOKEN,
        iat: agora,
        exp: agora + VALIDADE_TOKEN_SEGUNDOS,
    })}`;

    try {
        // No .env a chave fica numa linha só, com as quebras escritas como \n.
        const chave = env.SEARCH_CONSOLE_CHAVE_PRIVADA.replace(/\\n/g, "\n");

        return `${corpo}.${createSign("RSA-SHA256").update(corpo).sign(chave, "base64url")}`;
    } catch {
        throw new ErroSearchConsole("A chave em SEARCH_CONSOLE_CHAVE_PRIVADA não é válida.");
    }
};

const obterToken = async () => {
    if (tokenAcesso && tokenAcesso.expira_em > Date.now()) {
        return tokenAcesso.valor;
    }

    const corpo = esquemaToken.parse(
        await chamar(
            URL_TOKEN,
            {
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
                    assertion: assinarPedido(Math.floor(Date.now() / 1000)),
                }),
            },
            "token",
        ),
    );

    tokenAcesso = { valor: corpo.access_token, expira_em: Date.now() + corpo.expires_in * 1000 - FOLGA_TOKEN_MS };

    return tokenAcesso.valor;
};

const consultar = async ({ inicio, fim }: Periodo, consulta: object): Promise<Linha[]> => {
    const propriedade = encodeURIComponent(env.SEARCH_CONSOLE_PROPRIEDADE);
    const resposta = await chamar(
        `https://www.googleapis.com/webmasters/v3/sites/${propriedade}/searchAnalytics/query`,
        {
            headers: { "content-type": "application/json", authorization: `Bearer ${await obterToken()}` },
            body: JSON.stringify({ startDate: inicio, endDate: fim, ...consulta }),
        },
        "consulta",
    );

    return esquemaLinhas.parse(resposta).rows;
};

const converter = ({ clicks, impressions, position }: Linha) => ({
    cliques: clicks,
    impressoes: impressions,
    posicao: position,
});

/** Search Analytics do Google Search Console, com uma conta de serviço que só lê. */
export const provedorBuscaGoogle: ProvedorBusca = {
    configurado: () =>
        Boolean(env.SEARCH_CONSOLE_EMAIL && env.SEARCH_CONSOLE_CHAVE_PRIVADA && env.SEARCH_CONSOLE_PROPRIEDADE),

    buscarPaginas: async (periodo, trechoEndereco) => {
        const linhas = await consultar(periodo, {
            dimensions: ["page", "date"],
            rowLimit: MAXIMO_LINHAS,
            dimensionFilterGroups: [
                { filters: [{ dimension: "page", operator: "contains", expression: trechoEndereco }] },
            ],
        });

        return linhas.flatMap((linha) => {
            const [endereco = "", dia = ""] = linha.keys;

            return URL.canParse(endereco) ? [{ caminho: new URL(endereco).pathname, dia, ...converter(linha) }] : [];
        });
    },

    buscarTermos: async (periodo) => {
        const linhas = await consultar(periodo, { dimensions: ["query"], rowLimit: MAXIMO_TERMOS });

        return linhas.map((linha) => ({ termo: linha.keys[0] ?? "", ...converter(linha) }));
    },
};
