import { PermissaoAdmin, TipoPermissao } from "./enums/permissao-admin";

type DescricaoPermissao = {
    rotulo: string;
    tipo: TipoPermissao;
    /** Permissão que precisa estar liberada junto; `null` na que abre a tela. */
    requer: PermissaoAdmin | null;
};

/** Permissões liberadas (`true`) ou negadas (`false`) direto no administrador, por cima do perfil. */
export type SobreposicoesPermissao = Partial<Record<PermissaoAdmin, boolean>>;

const { PAGINA, FUNCIONALIDADE, INFORMACAO } = TipoPermissao;

export const PERMISSOES_ADMIN: Record<PermissaoAdmin, DescricaoPermissao> = {
    "clientes.visualizar": { rotulo: "Ver a lista e o cadastro dos clientes", tipo: PAGINA, requer: null },
    "clientes.funcionalidades": {
        rotulo: "Liberar e bloquear funcionalidades",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "clientes.bloquear": {
        rotulo: "Bloquear e desbloquear cliente",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "clientes.entrar": {
        rotulo: "Entrar como cliente, só para ver",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "clientes.entrar_editando": {
        rotulo: "Entrar como cliente podendo alterar",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_ENTRAR,
    },
    "assinatura.valores": {
        rotulo: "Ver o preço que o cliente paga",
        tipo: INFORMACAO,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "assinatura.faturas": {
        rotulo: "Ver as faturas",
        tipo: INFORMACAO,
        requer: PermissaoAdmin.ASSINATURA_VALORES,
    },
    "assinatura.teste": {
        rotulo: "Alterar o prazo do teste",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "assinatura.cota": {
        rotulo: "Dar orçamentos extras",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "assinatura.reenviar_cobranca": {
        rotulo: "Reenviar cobrança no WhatsApp",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ASSINATURA_FATURAS,
    },
    "assinatura.trocar_plano": {
        rotulo: "Trocar o plano",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ASSINATURA_VALORES,
    },
    "assinatura.preco": {
        rotulo: "Definir preço personalizado",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ASSINATURA_VALORES,
    },
    "assinatura.cortesia": {
        rotulo: "Dar e encerrar cortesia",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CLIENTES_VISUALIZAR,
    },
    "atendimentos.visualizar": {
        rotulo: "Ver os pedidos de suporte, problemas e sugestões",
        tipo: PAGINA,
        requer: null,
    },
    "atendimentos.responder": {
        rotulo: "Responder atendimentos e mudar a situação",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ATENDIMENTOS_VISUALIZAR,
    },
    "planos.visualizar": { rotulo: "Ver os planos e as versões", tipo: PAGINA, requer: null },
    "planos.criar": { rotulo: "Criar plano", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.PLANOS_VISUALIZAR },
    "planos.editar": { rotulo: "Editar plano", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.PLANOS_VISUALIZAR },
    "planos.arquivar": {
        rotulo: "Arquivar e desarquivar plano",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.PLANOS_VISUALIZAR,
    },
    "cupons.visualizar": { rotulo: "Ver os cupons e quem usou", tipo: PAGINA, requer: null },
    "cupons.criar": { rotulo: "Criar cupom", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.CUPONS_VISUALIZAR },
    "cupons.editar": {
        rotulo: "Editar, ativar e desativar cupom",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CUPONS_VISUALIZAR,
    },
    "cupons.excluir": {
        rotulo: "Excluir cupom que ninguém usou",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CUPONS_VISUALIZAR,
    },
    "blog.visualizar": { rotulo: "Ver os posts, os temas e as buscas do blog", tipo: PAGINA, requer: null },
    "blog.editar": {
        rotulo: "Escrever posts, organizar temas e gerar rascunhos com a IA",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.BLOG_VISUALIZAR,
    },
    "blog.publicar": {
        rotulo: "Publicar, arquivar e aceitar sugestões do blog",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.BLOG_EDITAR,
    },
    "ia.visualizar": { rotulo: "Ver modelos, preços, tarefas, prompts e câmbio da IA", tipo: PAGINA, requer: null },
    "ia.editar": {
        rotulo: "Alterar modelos, tarefas, prompts e fator de câmbio",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.IA_VISUALIZAR,
    },
    "ia.custos": { rotulo: "Ver os custos de IA e a margem por cliente", tipo: PAGINA, requer: null },
    "alertas.receber": {
        rotulo: "Receber os alertas no sino, no navegador e no Telegram",
        tipo: PAGINA,
        requer: null,
    },
    "sistema.visualizar": {
        rotulo: "Ver as filas, os webhooks, o gateway de pagamento e as falhas",
        tipo: PAGINA,
        requer: null,
    },
    "sistema.reprocessar": {
        rotulo: "Reprocessar jobs e webhooks e mexer nas filas",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.SISTEMA_VISUALIZAR,
    },
    "auditoria.visualizar": {
        rotulo: "Ver o registro das ações dos administradores",
        tipo: PAGINA,
        requer: null,
    },
    "titulares.atender": {
        rotulo: "Localizar os dados de um titular e encaminhar o pedido à empresa",
        tipo: PAGINA,
        requer: null,
    },
    "configuracoes.visualizar": { rotulo: "Ver as configurações", tipo: PAGINA, requer: null },
    "configuracoes.editar": {
        rotulo: "Alterar as configurações",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.CONFIGURACOES_VISUALIZAR,
    },
    "administradores.visualizar": { rotulo: "Ver os administradores", tipo: PAGINA, requer: null },
    "administradores.criar": {
        rotulo: "Cadastrar administrador",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ADMINISTRADORES_VISUALIZAR,
    },
    "administradores.editar": {
        rotulo: "Editar administrador, senha e 2FA",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ADMINISTRADORES_VISUALIZAR,
    },
    "administradores.excluir": {
        rotulo: "Excluir administrador",
        tipo: FUNCIONALIDADE,
        requer: PermissaoAdmin.ADMINISTRADORES_VISUALIZAR,
    },
    "perfis.visualizar": { rotulo: "Ver os perfis de acesso", tipo: PAGINA, requer: null },
    "perfis.criar": { rotulo: "Criar perfil", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.PERFIS_VISUALIZAR },
    "perfis.editar": { rotulo: "Editar perfil", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.PERFIS_VISUALIZAR },
    "perfis.excluir": { rotulo: "Excluir perfil", tipo: FUNCIONALIDADE, requer: PermissaoAdmin.PERFIS_VISUALIZAR },
};

const NOMES_MODULO: Record<string, string> = {
    clientes: "Clientes",
    assinatura: "Assinatura do cliente",
    atendimentos: "Atendimentos",
    planos: "Planos",
    cupons: "Cupons",
    blog: "Blog",
    ia: "IA",
    alertas: "Alertas",
    sistema: "Sistema",
    auditoria: "Auditoria",
    titulares: "Pedidos de titulares",
    configuracoes: "Configurações",
    administradores: "Administradores",
    perfis: "Perfis de acesso",
};

export const TODAS_PERMISSOES: PermissaoAdmin[] = Object.values(PermissaoAdmin);

/** Permissões agrupadas pelo trecho antes do ponto, com o nome de cada grupo. */
export const MODULOS_PERMISSAO = Object.entries(NOMES_MODULO).map(([modulo, nome]) => ({
    modulo,
    nome,
    permissoes: TODAS_PERMISSOES.filter((permissao) => permissao.startsWith(`${modulo}.`)),
}));

const ordenar = (permissoes: Iterable<PermissaoAdmin>): PermissaoAdmin[] => {
    const conjunto = new Set(permissoes);

    return TODAS_PERMISSOES.filter((permissao) => conjunto.has(permissao));
};

/** Acrescenta a permissão e todas as que ela requer. */
export const marcarPermissao = (marcadas: PermissaoAdmin[], permissao: PermissaoAdmin): PermissaoAdmin[] => {
    const { requer } = PERMISSOES_ADMIN[permissao];

    return ordenar([...(requer ? marcarPermissao(marcadas, requer) : marcadas), permissao]);
};

/** Tira a permissão e todas as que dependem dela. */
export const desmarcarPermissao = (marcadas: PermissaoAdmin[], permissao: PermissaoAdmin): PermissaoAdmin[] => {
    const dependentes = marcadas.filter((marcada) => PERMISSOES_ADMIN[marcada].requer === permissao);

    return dependentes.reduce(desmarcarPermissao, marcadas).filter((marcada) => marcada !== permissao);
};

/** Permissões do perfil com o que foi liberado ou negado só para o administrador. */
export const aplicarSobreposicoes = (
    doPerfil: PermissaoAdmin[],
    sobreposicoes: SobreposicoesPermissao,
): PermissaoAdmin[] => {
    return TODAS_PERMISSOES.filter((permissao) => sobreposicoes[permissao] ?? doPerfil.includes(permissao));
};

/** Primeira permissão marcada sem a que ela requer, como frase; `null` quando está tudo certo. */
export const descreverDependenciaFaltando = (permissoes: PermissaoAdmin[]): string | null => {
    for (const permissao of permissoes) {
        const { rotulo, requer } = PERMISSOES_ADMIN[permissao];

        if (requer && !permissoes.includes(requer)) {
            return `Para liberar "${rotulo}", libere também "${PERMISSOES_ADMIN[requer].rotulo}".`;
        }
    }

    return null;
};
