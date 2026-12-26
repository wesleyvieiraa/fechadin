import type { AutorAtendimento, StatusAtendimento, TipoAtendimento } from "../enums/atendimento";
import type { SituacaoAtendimentoAdmin } from "../esquemas/atendimento";
import type { PaginaResultado } from "./listagem";

export type MensagemAtendimento = {
    id: string;
    autor: AutorAtendimento;
    /** `null` quando a conta de quem escreveu foi excluída e, na plataforma, em toda mensagem do suporte. */
    autor_nome: string | null;
    texto: string;
    /** URLs temporárias. */
    anexos: { id: string; url: string }[];
    criado_em: string;
};

/** Linha da lista da plataforma. */
export type ResumoAtendimento = {
    id: string;
    tipo: TipoAtendimento;
    status: StatusAtendimento;
    assunto: string;
    /** Há resposta do suporte que a empresa ainda não abriu. */
    nao_lido: boolean;
    ultima_mensagem_em: string;
    criado_em: string;
};

export type Atendimento = ResumoAtendimento & { mensagens: MensagemAtendimento[] };

/** Resposta de `GET /web/atendimentos/resumo`. */
export type ContagemAtendimentos = { nao_lidos: number };

/** Linha da lista do admin. */
export type ResumoAtendimentoAdmin = Omit<ResumoAtendimento, "nao_lido"> & {
    empresa_id: string;
    empresa_nome: string;
    /** A última mensagem é da empresa e o atendimento não está resolvido. */
    aguardando_resposta: boolean;
};

export type AtendimentoAdmin = ResumoAtendimentoAdmin & {
    /** Quem abriu; `null` quando a conta do usuário foi excluída. */
    usuario_nome: string | null;
    usuario_email: string | null;
    mensagens: MensagemAtendimento[];
};

export type ListaAtendimentosAdmin = PaginaResultado<ResumoAtendimentoAdmin> & {
    contagens: Record<SituacaoAtendimentoAdmin, number>;
};
