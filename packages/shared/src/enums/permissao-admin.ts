/** Chaves de permissão do painel administrativo, na ordem em que aparecem nas telas. */
export const PermissaoAdmin = {
    CLIENTES_VISUALIZAR: "clientes.visualizar",
    CLIENTES_FUNCIONALIDADES: "clientes.funcionalidades",
    CLIENTES_BLOQUEAR: "clientes.bloquear",
    CLIENTES_ENTRAR: "clientes.entrar",
    CLIENTES_ENTRAR_EDITANDO: "clientes.entrar_editando",

    ASSINATURA_VALORES: "assinatura.valores",
    ASSINATURA_FATURAS: "assinatura.faturas",
    ASSINATURA_TESTE: "assinatura.teste",
    ASSINATURA_COTA: "assinatura.cota",
    ASSINATURA_REENVIAR_COBRANCA: "assinatura.reenviar_cobranca",
    ASSINATURA_TROCAR_PLANO: "assinatura.trocar_plano",
    ASSINATURA_PRECO: "assinatura.preco",
    ASSINATURA_CORTESIA: "assinatura.cortesia",

    ATENDIMENTOS_VISUALIZAR: "atendimentos.visualizar",
    ATENDIMENTOS_RESPONDER: "atendimentos.responder",

    PLANOS_VISUALIZAR: "planos.visualizar",
    PLANOS_CRIAR: "planos.criar",
    PLANOS_EDITAR: "planos.editar",
    PLANOS_ARQUIVAR: "planos.arquivar",

    CUPONS_VISUALIZAR: "cupons.visualizar",
    CUPONS_CRIAR: "cupons.criar",
    CUPONS_EDITAR: "cupons.editar",
    CUPONS_EXCLUIR: "cupons.excluir",

    BLOG_VISUALIZAR: "blog.visualizar",
    BLOG_EDITAR: "blog.editar",
    BLOG_PUBLICAR: "blog.publicar",

    IA_VISUALIZAR: "ia.visualizar",
    IA_EDITAR: "ia.editar",
    IA_CUSTOS: "ia.custos",

    ALERTAS_RECEBER: "alertas.receber",

    SISTEMA_VISUALIZAR: "sistema.visualizar",
    SISTEMA_REPROCESSAR: "sistema.reprocessar",

    AUDITORIA_VISUALIZAR: "auditoria.visualizar",

    TITULARES_ATENDER: "titulares.atender",

    CONFIGURACOES_VISUALIZAR: "configuracoes.visualizar",
    CONFIGURACOES_EDITAR: "configuracoes.editar",

    ADMINISTRADORES_VISUALIZAR: "administradores.visualizar",
    ADMINISTRADORES_CRIAR: "administradores.criar",
    ADMINISTRADORES_EDITAR: "administradores.editar",
    ADMINISTRADORES_EXCLUIR: "administradores.excluir",

    PERFIS_VISUALIZAR: "perfis.visualizar",
    PERFIS_CRIAR: "perfis.criar",
    PERFIS_EDITAR: "perfis.editar",
    PERFIS_EXCLUIR: "perfis.excluir",
} as const;

export type PermissaoAdmin = (typeof PermissaoAdmin)[keyof typeof PermissaoAdmin];

/** Página abre a tela, funcionalidade libera uma ação e informação mostra um dado. */
export const TipoPermissao = {
    PAGINA: "pagina",
    FUNCIONALIDADE: "funcionalidade",
    INFORMACAO: "informacao",
} as const;

export type TipoPermissao = (typeof TipoPermissao)[keyof typeof TipoPermissao];

export const NOMES_TIPO_PERMISSAO: Record<TipoPermissao, string> = {
    pagina: "Página",
    funcionalidade: "Ação",
    informacao: "Informação",
};
