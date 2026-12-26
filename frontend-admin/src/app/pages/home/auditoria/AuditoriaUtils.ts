import {
    type AcaoAuditoria,
    AREAS_AUDITORIA,
    type AreaAuditoria,
    type Auditoria,
    type EntidadeAuditoria,
    formatarCentavos,
} from "@fechadin/shared";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

const ROTULOS_AREA: Record<AreaAuditoria, string> = {
    todas: "Todas",
    clientes: "Clientes",
    planos: "Planos",
    cupons: "Cupons",
    blog: "Blog",
    ia: "IA",
    configuracoes: "Configurações",
    acessos: "Acessos",
    sistema: "Sistema",
    privacidade: "Privacidade",
};

export const OPCOES_AREA: OpcaoSituacao<AreaAuditoria>[] = AREAS_AUDITORIA.map((valor) => ({
    valor,
    rotulo: ROTULOS_AREA[valor],
}));

export const ROTULOS_ACAO: Record<AcaoAuditoria, string> = {
    entrar: "Entrou no painel",
    criar: "Criou",
    editar: "Editou",
    excluir: "Excluiu",
    arquivar: "Arquivou",
    desarquivar: "Desarquivou",
    ativar: "Pôs em uso",
    desativar: "Desativou",
    redefinir_2fa: "Redefiniu o 2FA",
    alterar_prazo_teste: "Alterou o prazo do teste",
    trocar_plano: "Trocou o plano",
    definir_preco: "Definiu o preço",
    conceder_cortesia: "Deu cortesia",
    encerrar_cortesia: "Encerrou a cortesia",
    adicionar_cota: "Deu orçamentos extras",
    bloquear: "Bloqueou",
    desbloquear: "Desbloqueou",
    entrar_como_cliente: "Entrou como cliente",
    alterar_como_cliente: "Alterou como cliente",
    definir_funcionalidades: "Mudou as funcionalidades",
    reenviar_cobranca: "Reenviou a cobrança",
    reprocessar: "Reprocessou",
    gerenciar_fila: "Mexeu na fila",
    encaminhar: "Encaminhou",
    responder: "Respondeu",
    publicar: "Publicou",
    recusar: "Recusou a sugestão",
};

export const ROTULOS_ENTIDADE: Record<EntidadeAuditoria, string> = {
    empresas: "Cliente",
    faturas: "Fatura",
    planos: "Plano",
    cupons: "Cupom",
    ia_modelos: "Modelo de IA",
    ia_tarefas: "Tarefa de IA",
    ia_prompts: "Prompt de IA",
    configuracoes: "Configurações",
    administradores: "Administrador",
    perfis_acesso: "Perfil de acesso",
    jobs: "Job da fila",
    eventos_webhook: "Webhook",
    pedidos_titular: "Pedido de titular",
    atendimentos: "Atendimento",
    blog_posts: "Post do blog",
    blog_temas: "Tema do blog",
};

/** Lê a área da URL; valor desconhecido volta para "todas". */
export const lerArea = (valor: string | null): AreaAuditoria => {
    return AREAS_AUDITORIA.find((area) => area === valor) ?? "todas";
};

/** Nome do registro afetado para a tabela; avisa quando ele não existe mais. */
export const descreverAlvo = ({ alvo_nome, entidade_id }: Auditoria): string => {
    if (alvo_nome) {
        return alvo_nome;
    }

    return entidade_id ? "Registro excluído" : "-";
};

export type Mudanca = {
    campo: string;
    antes: string;
    depois: string;
};

/** Valor gravado na auditoria como texto de tela; centavos saem em reais e objetos e listas em JSON indentado. */
export const formatarValor = (valor: unknown, campo = ""): string => {
    if (valor === null || valor === undefined || valor === "") {
        return "-";
    }

    if (typeof valor === "number" && campo.endsWith("_centavos")) {
        return formatarCentavos(valor);
    }

    if (typeof valor === "boolean") {
        return valor ? "Sim" : "Não";
    }

    if (typeof valor === "object") {
        return JSON.stringify(valor, null, 2);
    }

    return String(valor);
};

/** Campos que mudaram entre o antes e o depois, na ordem em que aparecem; sem antes, todos os do depois. */
export const listarMudancas = ({ antes, depois }: Pick<Auditoria, "antes" | "depois">): Mudanca[] => {
    const campos = [...new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])];

    return campos
        .filter((campo) => JSON.stringify(antes?.[campo]) !== JSON.stringify(depois?.[campo]))
        .map((campo) => ({
            campo,
            antes: formatarValor(antes?.[campo], campo),
            depois: formatarValor(depois?.[campo], campo),
        }));
};
