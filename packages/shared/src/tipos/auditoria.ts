import type { AcaoAuditoria, AreaAuditoria, EntidadeAuditoria } from "../enums/auditoria";
import type { PaginaResultado } from "./listagem";

/** Linha da auditoria do admin. */
export type Auditoria = {
    id: string;
    acao: AcaoAuditoria;
    entidade: EntidadeAuditoria;
    entidade_id: string | null;
    /** Nome do registro afetado; `null` quando ele foi excluído ou a ação não tem registro (configurações). */
    alvo_nome: string | null;
    /** Empresa ligada ao registro (o próprio cliente ou o dono da fatura), para o link. */
    empresa_id: string | null;
    /** `null` quando o administrador foi excluído. */
    administrador_id: string | null;
    administrador_nome: string | null;
    antes: Record<string, unknown> | null;
    depois: Record<string, unknown> | null;
    ip: string | null;
    criado_em: string;
};

export type ListaAuditorias = PaginaResultado<Auditoria> & {
    /** Quantos registros há em cada área, sem a busca. */
    contagens: Record<AreaAuditoria, number>;
};
