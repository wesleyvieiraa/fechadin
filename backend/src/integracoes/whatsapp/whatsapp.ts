import type { IncomingHttpHeaders } from "node:http";

/** Templates aprovados na Meta, os únicos que podem abrir uma conversa. */
export const TemplateWhatsapp = {
    CODIGO_VERIFICACAO: "codigo_verificacao",
    /** Cliente e número do orçamento. */
    ORCAMENTO_VISUALIZADO: "orcamento_visualizado",
    /** Quem aprovou e número do orçamento. */
    ORCAMENTO_APROVADO: "orcamento_aprovado",
    /** Cliente e número do orçamento. */
    ALTERACAO_SOLICITADA: "alteracao_solicitada",
    /** Quem pagou, a etapa com o valor e número do orçamento. */
    PAGAMENTO_RECEBIDO: "pagamento_recebido",
    /** Plano, último dia antes do bloqueio e endereço para assinar. */
    TESTE_TERMINOU: "teste_terminou",
    /** Plano, valor, último dia antes do bloqueio e endereço da tela de assinatura. */
    FATURA_VENCENDO: "fatura_vencendo",
    /** Descrição, valor, vencimento e endereço da tela de assinatura. */
    FATURA_EM_ABERTO: "fatura_em_aberto",
    /** Plano e endereço para regularizar. */
    ASSINATURA_BLOQUEADA: "assinatura_bloqueada",
    /** Dia da exclusão e endereço da plataforma. */
    CONTA_INATIVA: "conta_inativa",
} as const;

export type TemplateWhatsapp = (typeof TemplateWhatsapp)[keyof typeof TemplateWhatsapp];

export type MensagemTemplate = {
    wa_id: string;
    template: TemplateWhatsapp;
    /** Valores das variáveis do template, na ordem em que aparecem no texto. */
    parametros: string[];
};

export type MensagemTexto = { wa_id: string; texto: string };

export type MensagemDocumento = {
    wa_id: string;
    nome_arquivo: string;
    mime: string;
    conteudo: Buffer;
    legenda: string;
};

export type MidiaBaixada = { conteudo: Buffer; mime: string };

/** Mídia recebida: com o conteúdo junto ou só com o id para baixar depois. */
export type MidiaRecebida = {
    tipo: "imagem" | "audio" | "documento";
    mime: string;
    nome_arquivo: string | null;
    provedor_midia_id: string | null;
    conteudo: Buffer | null;
};

/** Mensagem de entrada no mesmo formato para todos os provedores. */
export type MensagemRecebida = {
    message_id: string;
    /** Só dígitos, já com o nono dígito dos celulares brasileiros. */
    wa_id: string;
    texto: string;
    midia: MidiaRecebida | null;
    /** O provedor entregou um tipo que o sistema não lê (figurinha, localização, contato...). */
    nao_suportada: boolean;
};

/** Os envios devolvem o id da mensagem no WhatsApp, quando o provedor informa. */
export type CanalMensagem = {
    enviarTexto: (mensagem: MensagemTexto) => Promise<string | null>;
    enviarDocumento: (mensagem: MensagemDocumento) => Promise<string | null>;
    enviarTemplate: (mensagem: MensagemTemplate) => Promise<string | null>;
    baixarMidia: (provedorMidiaId: string) => Promise<MidiaBaixada>;
    webhook: {
        limite_corpo_bytes: number;
        /** Confere quem mandou, antes de qualquer outra leitura do conteúdo. */
        conferir: (corpoBruto: Buffer, cabecalhos: IncomingHttpHeaders) => boolean;
        /** Devolve só as mensagens diretas de outras pessoas; os demais avisos viram lista vazia. */
        interpretar: (corpo: unknown) => MensagemRecebida[];
        /** Resposta ao pedido de ativação do webhook; `null` recusa. */
        confirmar: (parametros: Record<string, unknown>) => string | null;
    };
};

/** Falha do provedor; `definitivo` quando repetir o mesmo pedido não adianta. */
export class ErroCanal extends Error {
    readonly definitivo: boolean;

    constructor(mensagem: string, definitivo: boolean) {
        super(mensagem);

        this.definitivo = definitivo;
    }
}
