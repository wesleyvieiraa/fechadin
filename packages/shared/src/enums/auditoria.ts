/** Ações registradas em `auditorias`, gravadas como texto. */
export const AcaoAuditoria = {
    ENTRAR: "entrar",
    CRIAR: "criar",
    EDITAR: "editar",
    EXCLUIR: "excluir",
    ARQUIVAR: "arquivar",
    DESARQUIVAR: "desarquivar",
    ATIVAR: "ativar",
    DESATIVAR: "desativar",
    REDEFINIR_2FA: "redefinir_2fa",
    ALTERAR_PRAZO_TESTE: "alterar_prazo_teste",
    TROCAR_PLANO: "trocar_plano",
    DEFINIR_PRECO: "definir_preco",
    CONCEDER_CORTESIA: "conceder_cortesia",
    ENCERRAR_CORTESIA: "encerrar_cortesia",
    ADICIONAR_COTA: "adicionar_cota",
    BLOQUEAR: "bloquear",
    DESBLOQUEAR: "desbloquear",
    ENTRAR_COMO_CLIENTE: "entrar_como_cliente",
    ALTERAR_COMO_CLIENTE: "alterar_como_cliente",
    DEFINIR_FUNCIONALIDADES: "definir_funcionalidades",
    REENVIAR_COBRANCA: "reenviar_cobranca",
    REPROCESSAR: "reprocessar",
    GERENCIAR_FILA: "gerenciar_fila",
    ENCAMINHAR: "encaminhar",
    RESPONDER: "responder",
    PUBLICAR: "publicar",
    RECUSAR: "recusar",
} as const;

export type AcaoAuditoria = (typeof AcaoAuditoria)[keyof typeof AcaoAuditoria];

/** Tabela do registro afetado; `entidade_id` aponta para a linha, quando há uma. */
export const EntidadeAuditoria = {
    EMPRESAS: "empresas",
    FATURAS: "faturas",
    PLANOS: "planos",
    CUPONS: "cupons",
    IA_MODELOS: "ia_modelos",
    IA_TAREFAS: "ia_tarefas",
    IA_PROMPTS: "ia_prompts",
    CONFIGURACOES: "configuracoes",
    ADMINISTRADORES: "administradores",
    PERFIS_ACESSO: "perfis_acesso",
    JOBS: "jobs",
    EVENTOS_WEBHOOK: "eventos_webhook",
    PEDIDOS_TITULAR: "pedidos_titular",
    ATENDIMENTOS: "atendimentos",
    BLOG_POSTS: "blog_posts",
    BLOG_TEMAS: "blog_temas",
} as const;

export type EntidadeAuditoria = (typeof EntidadeAuditoria)[keyof typeof EntidadeAuditoria];

export const AREAS_AUDITORIA = [
    "todas",
    "clientes",
    "planos",
    "cupons",
    "blog",
    "ia",
    "configuracoes",
    "acessos",
    "sistema",
    "privacidade",
] as const;

export type AreaAuditoria = (typeof AREAS_AUDITORIA)[number];

/** Entidades de cada área do filtro da auditoria. */
export const ENTIDADES_AREA_AUDITORIA: Record<Exclude<AreaAuditoria, "todas">, EntidadeAuditoria[]> = {
    clientes: [EntidadeAuditoria.EMPRESAS, EntidadeAuditoria.FATURAS, EntidadeAuditoria.ATENDIMENTOS],
    planos: [EntidadeAuditoria.PLANOS],
    cupons: [EntidadeAuditoria.CUPONS],
    blog: [EntidadeAuditoria.BLOG_POSTS, EntidadeAuditoria.BLOG_TEMAS],
    ia: [EntidadeAuditoria.IA_MODELOS, EntidadeAuditoria.IA_TAREFAS, EntidadeAuditoria.IA_PROMPTS],
    configuracoes: [EntidadeAuditoria.CONFIGURACOES],
    acessos: [EntidadeAuditoria.ADMINISTRADORES, EntidadeAuditoria.PERFIS_ACESSO],
    sistema: [EntidadeAuditoria.JOBS, EntidadeAuditoria.EVENTOS_WEBHOOK],
    privacidade: [EntidadeAuditoria.PEDIDOS_TITULAR],
};
