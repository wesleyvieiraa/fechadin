import type { EventoConversao, PlataformaAnuncio } from "@fechadin/shared";

/** Conversão pronta para enviar; e-mail e telefone vão em claro e cada adapter aplica o hash que a plataforma pede. */
export type ConversaoAnuncio = {
    evento: EventoConversao;
    /** Id estável do evento, usado pelas plataformas para descartar repetições. */
    evento_id: string;
    ocorrido_em: Date;
    valor_centavos: number | null;
    empresa_id: string;
    email: string;
    /** Número no formato internacional, só dígitos. */
    telefone: string;
    ip: string;
    user_agent: string | null;
    gclid: string | null;
    gbraid: string | null;
    wbraid: string | null;
    fbc: string | null;
    fbp: string | null;
};

export interface CanalConversao {
    plataforma: PlataformaAnuncio;
    /** `false` quando faltam as credenciais no ambiente. */
    configurado: () => boolean;
    /** `false` quando a conversão não tem como ser atribuída nesta plataforma (ex.: sem clique do Google). */
    aceita: (conversao: ConversaoAnuncio) => boolean;
    enviar: (conversao: ConversaoAnuncio) => Promise<void>;
}

/** Falha da plataforma; com `definitivo`, repetir o envio não adianta. */
export class ErroConversao extends Error {
    constructor(
        message: string,
        readonly definitivo: boolean,
    ) {
        super(message);
        this.name = "ErroConversao";
    }
}

/** Status que indicam pedido recusado: repetir não muda a resposta. */
export const ehRecusaDefinitiva = (status: number) => status >= 400 && status < 500 && status !== 429;
