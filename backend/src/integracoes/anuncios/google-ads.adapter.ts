import { type EventoConversao, PlataformaAnuncio } from "@fechadin/shared";

import { env } from "../../config/env";
import { type CanalConversao, type ConversaoAnuncio, ErroConversao, ehRecusaDefinitiva } from "./anuncios";
import { gerarHash } from "./hash";

/** Versão da Google Ads API; cada uma vale por cerca de um ano, então revise ao atualizar o projeto. */
const VERSAO_API = "v22";
const TEMPO_LIMITE_MS = 10_000;
/** O token de acesso vale 1 hora; renovamos um pouco antes. */
const FOLGA_TOKEN_MS = 5 * 60 * 1000;

let tokenAcesso: { valor: string; expira_em: number } | null = null;

const ACOES_CONVERSAO: Record<EventoConversao, () => string> = {
    cadastro: () => env.GOOGLE_ADS_CONVERSAO_CADASTRO_ID,
    assinatura: () => env.GOOGLE_ADS_CONVERSAO_ASSINATURA_ID,
};

const chamar = async (url: string, opcoes: RequestInit, descricao: string) => {
    let resposta: Response;

    try {
        resposta = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
    } catch {
        throw new ErroConversao(`Não foi possível falar com o Google (${descricao}).`, false);
    }

    if (!resposta.ok) {
        throw new ErroConversao(
            `O Google recusou o pedido (${descricao}): erro ${resposta.status}`,
            ehRecusaDefinitiva(resposta.status),
        );
    }

    return resposta.json() as Promise<unknown>;
};

const obterToken = async () => {
    if (tokenAcesso && tokenAcesso.expira_em > Date.now()) {
        return tokenAcesso.valor;
    }

    const corpo = (await chamar(
        "https://oauth2.googleapis.com/token",
        {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                grant_type: "refresh_token",
                client_id: env.GOOGLE_ADS_CLIENT_ID,
                client_secret: env.GOOGLE_ADS_CLIENT_SECRET,
                refresh_token: env.GOOGLE_ADS_REFRESH_TOKEN,
            }),
        },
        "token",
    )) as { access_token: string; expires_in: number };

    tokenAcesso = { valor: corpo.access_token, expira_em: Date.now() + corpo.expires_in * 1000 - FOLGA_TOKEN_MS };

    return tokenAcesso.valor;
};

/** "2026-12-18 13:45:00+00:00", o formato que a API aceita. */
const formatarDataHora = (data: Date) => `${data.toISOString().slice(0, 19).replace("T", " ")}+00:00`;

const montarClique = ({ gclid, gbraid, wbraid }: ConversaoAnuncio) => {
    if (gclid) {
        return { gclid };
    }

    return gbraid ? { gbraid } : { wbraid };
};

/** Conversões offline (upload de cliques) da Google Ads API, com e-mail e telefone para as conversões otimizadas. */
export const canalGoogleAds: CanalConversao = {
    plataforma: PlataformaAnuncio.GOOGLE_ADS,

    configurado: () =>
        Boolean(
            env.GOOGLE_ADS_DEVELOPER_TOKEN &&
            env.GOOGLE_ADS_CLIENT_ID &&
            env.GOOGLE_ADS_CLIENT_SECRET &&
            env.GOOGLE_ADS_REFRESH_TOKEN &&
            env.GOOGLE_ADS_CUSTOMER_ID,
        ),

    aceita: (conversao) =>
        Boolean(conversao.gclid || conversao.gbraid || conversao.wbraid) &&
        Boolean(ACOES_CONVERSAO[conversao.evento]()),

    enviar: async (conversao) => {
        const clienteId = env.GOOGLE_ADS_CUSTOMER_ID.replace(/\D/g, "");
        const cabecalhos: Record<string, string> = {
            "content-type": "application/json",
            authorization: `Bearer ${await obterToken()}`,
            "developer-token": env.GOOGLE_ADS_DEVELOPER_TOKEN,
        };

        if (env.GOOGLE_ADS_LOGIN_CUSTOMER_ID) {
            cabecalhos["login-customer-id"] = env.GOOGLE_ADS_LOGIN_CUSTOMER_ID.replace(/\D/g, "");
        }

        const corpo = {
            partialFailure: true,
            conversions: [
                {
                    ...montarClique(conversao),
                    conversionAction: `customers/${clienteId}/conversionActions/${ACOES_CONVERSAO[conversao.evento]()}`,
                    conversionDateTime: formatarDataHora(conversao.ocorrido_em),
                    orderId: conversao.evento_id,
                    ...(conversao.valor_centavos === null
                        ? {}
                        : { conversionValue: conversao.valor_centavos / 100, currencyCode: "BRL" }),
                    userIdentifiers: [
                        { hashedEmail: gerarHash(conversao.email) },
                        { hashedPhoneNumber: gerarHash(`+${conversao.telefone}`) },
                    ],
                    consent: { adUserData: "GRANTED", adPersonalization: "GRANTED" },
                },
            ],
        };

        const resposta = (await chamar(
            `https://googleads.googleapis.com/${VERSAO_API}/customers/${clienteId}:uploadClickConversions`,
            { method: "POST", headers: cabecalhos, body: JSON.stringify(corpo) },
            "conversão",
        )) as { partialFailureError?: { message?: string } };

        if (resposta.partialFailureError) {
            throw new ErroConversao(
                `O Google recusou a conversão: ${resposta.partialFailureError.message ?? "motivo não informado"}`,
                true,
            );
        }
    },
};
