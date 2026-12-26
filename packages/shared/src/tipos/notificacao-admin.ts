import type { TipoNotificacaoAdmin } from "../enums/tipo-notificacao-admin";

export type NotificacaoAdmin = {
    id: string;
    tipo: TipoNotificacaoAdmin;
    titulo: string;
    mensagem: string;
    /** Referências para abrir o assunto. */
    dados: {
        empresa_id?: string;
        mes?: string;
        dia?: string;
        fila?: string;
        atendimento_id?: string;
        caminho_blog?: string;
    };
    /** A caixa é compartilhada: lida por um administrador, lida para todos. */
    lida_em: string | null;
    criado_em: string;
};

export type CaixaNotificacoesAdmin = {
    /** As mais recentes, lidas ou não. */
    notificacoes: NotificacaoAdmin[];
    nao_lidas: number;
};

export type SituacaoTelegram = {
    /** Há bot configurado no servidor. */
    configurado: boolean;
    /** O administrador da sessão já conectou o Telegram dele. */
    conectado: boolean;
};

export type LinkTelegram = {
    link: string;
    validade_minutos: number;
};
