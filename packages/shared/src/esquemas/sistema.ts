import { z } from "zod";

import { NOMES_FILA } from "../enums/fila";
import { esquemaFiltrosListagem } from "./listagem";

export const FILTROS_FILA_FALHAS = ["todas", ...NOMES_FILA] as const;

export type FiltroFilaFalhas = (typeof FILTROS_FILA_FALHAS)[number];

/** Jobs que esgotaram as tentativas; a busca procura no nome do job, no motivo e na empresa. */
export const esquemaFiltrosFalhas = esquemaFiltrosListagem.extend({
    fila: z.enum(FILTROS_FILA_FALHAS),
    ordenar_por: z.enum(["falhou_em"]),
});

export type FiltrosFalhas = z.infer<typeof esquemaFiltrosFalhas>;

export const SITUACOES_WEBHOOK = ["todos", "processados", "nao_processados"] as const;

export type SituacaoWebhook = (typeof SITUACOES_WEBHOOK)[number];

/** Avisos recebidos dos provedores; a busca procura no tipo e no id do evento. */
export const esquemaFiltrosWebhooks = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_WEBHOOK),
    ordenar_por: z.enum(["recebido_em"]),
});

export type FiltrosWebhooks = z.infer<typeof esquemaFiltrosWebhooks>;

export const SITUACOES_GATEWAY = ["todas", "aceitas", "recusadas", "falhas", "avisos"] as const;

export type SituacaoGateway = (typeof SITUACOES_GATEWAY)[number];

/** Registros do provedor de pagamento; a busca procura no cliente, na operação, no caminho e no id da cobrança. */
export const esquemaFiltrosGateway = esquemaFiltrosListagem.extend({
    situacao: z.enum(SITUACOES_GATEWAY),
    ordenar_por: z.enum(["criado_em"]),
});

export type FiltrosGateway = z.infer<typeof esquemaFiltrosGateway>;
