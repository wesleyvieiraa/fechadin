import {
    type EstadoEventoWebhook,
    FILTROS_FILA_FALHAS,
    type FiltroFilaFalhas,
    type NomeFila,
    SITUACOES_WEBHOOK,
    type SituacaoWebhook,
} from "@fechadin/shared";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

type PropsCarimbo = { rotulo: string; variante: "neutro" | "marca" | "sucesso" | "alerta" | "erro" };

export const DESCRICOES_FILA: Record<NomeFila, { nome: string; descricao: string }> = {
    entrada: { nome: "Entrada", descricao: "Mensagens recebidas no WhatsApp" },
    midia: { nome: "Mídia", descricao: "Leitura de áudios, fotos, PDFs e links" },
    ia: { nome: "IA", descricao: "Montagem e edição dos orçamentos" },
    pdf: { nome: "PDF", descricao: "Geração dos PDFs" },
    saida: { nome: "Saída", descricao: "Envios no WhatsApp e por e-mail" },
    pagamentos: { nome: "Pagamentos", descricao: "Avisos do Asaas e cobranças" },
    agendados: { nome: "Agendados", descricao: "Câmbio, atrasos, limpezas e expirações" },
};

export const OPCOES_FILA: OpcaoSituacao<FiltroFilaFalhas>[] = FILTROS_FILA_FALHAS.map((valor) => ({
    valor,
    rotulo: valor === "todas" ? "Todas" : DESCRICOES_FILA[valor].nome,
}));

const ROTULOS_SITUACAO_WEBHOOK: Record<SituacaoWebhook, string> = {
    todos: "Todos",
    processados: "Processados",
    nao_processados: "Não processados",
};

export const OPCOES_SITUACAO_WEBHOOK: OpcaoSituacao<SituacaoWebhook>[] = SITUACOES_WEBHOOK.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO_WEBHOOK[valor],
}));

const CARIMBOS_ESTADO_WEBHOOK: Record<EstadoEventoWebhook, PropsCarimbo> = {
    processado: { rotulo: "Processado", variante: "sucesso" },
    na_fila: { rotulo: "Na fila", variante: "neutro" },
    falhou: { rotulo: "Falhou", variante: "erro" },
    sem_job: { rotulo: "Não processado", variante: "alerta" },
};

export const obterCarimboWebhook = (estado: EstadoEventoWebhook): PropsCarimbo => CARIMBOS_ESTADO_WEBHOOK[estado];

/** Só o aviso que falhou ou ficou sem job pode voltar para a fila. */
export const podeReprocessarWebhook = (estado: EstadoEventoWebhook): boolean => {
    return estado === "falhou" || estado === "sem_job";
};

/** Lê o filtro da URL; valor desconhecido volta para o primeiro da lista. */
export const lerFiltro = <Valor extends string>(valor: string | null, opcoes: readonly Valor[]): Valor => {
    return opcoes.find((opcao) => opcao === valor) ?? opcoes[0]!;
};

/** Primeira linha do motivo da falha, que costuma trazer a pilha de chamadas em seguida. */
export const resumirMotivo = (motivo: string | null): string => {
    const primeiraLinha = motivo?.split("\n")[0]?.trim();

    return primeiraLinha || "Sem motivo registrado";
};

/** Conteúdo gravado como JSON indentado, para ler no modal. */
export const formatarJson = (conteudo: unknown): string => JSON.stringify(conteudo, null, 2) ?? "-";
