import { EventoConversao, PlataformaAnuncio } from "@fechadin/shared";

import { env } from "../../config/env";
import { type CanalConversao, ErroConversao, ehRecusaDefinitiva } from "./anuncios";
import { gerarHash } from "./hash";

/** Versão da Graph API; a Meta mantém cada uma por cerca de dois anos. */
const VERSAO_GRAPH = "v23.0";
const TEMPO_LIMITE_MS = 10_000;

const NOMES_EVENTO: Record<EventoConversao, string> = {
    cadastro: "CompleteRegistration",
    assinatura: "Subscribe",
};

/** Conversions API da Meta. O token vai na URL: nenhum erro do `fetch` sai daqui. */
export const canalMetaConversoes: CanalConversao = {
    plataforma: PlataformaAnuncio.META,

    configurado: () => Boolean(env.META_PIXEL_ID && env.META_CONVERSOES_TOKEN),

    aceita: () => true,

    enviar: async (conversao) => {
        const evento = {
            event_name: NOMES_EVENTO[conversao.evento],
            event_time: Math.floor(conversao.ocorrido_em.getTime() / 1000),
            event_id: conversao.evento_id,
            action_source: "website",
            event_source_url:
                conversao.evento === EventoConversao.CADASTRO ? `${env.LANDING_URL}/cadastro/` : undefined,
            user_data: {
                em: [gerarHash(conversao.email)],
                ph: [gerarHash(conversao.telefone)],
                external_id: [gerarHash(conversao.empresa_id)],
                client_ip_address: conversao.ip,
                client_user_agent: conversao.user_agent ?? undefined,
                fbc: conversao.fbc ?? undefined,
                fbp: conversao.fbp ?? undefined,
            },
            custom_data:
                conversao.valor_centavos === null
                    ? undefined
                    : { currency: "BRL", value: conversao.valor_centavos / 100 },
        };
        const url = `https://graph.facebook.com/${VERSAO_GRAPH}/${env.META_PIXEL_ID}/events?access_token=${env.META_CONVERSOES_TOKEN}`;
        let resposta: Response;

        try {
            resposta = await fetch(url, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ data: [evento] }),
                signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
            });
        } catch {
            throw new ErroConversao("Não foi possível falar com a Meta.", false);
        }

        if (!resposta.ok) {
            throw new ErroConversao(
                `A Meta recusou a conversão: erro ${resposta.status}`,
                ehRecusaDefinitiva(resposta.status),
            );
        }
    },
};
