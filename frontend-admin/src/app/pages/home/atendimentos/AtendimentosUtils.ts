import {
    NOMES_STATUS_ATENDIMENTO,
    SITUACOES_ATENDIMENTO_ADMIN,
    type SituacaoAtendimentoAdmin,
    StatusAtendimento,
    type TipoFiltroAtendimento,
    TIPOS_FILTRO_ATENDIMENTO,
} from "@fechadin/shared";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

const ROTULOS_SITUACAO: Record<SituacaoAtendimentoAdmin, string> = {
    todas: "Todas",
    recebido: "Recebidos",
    em_analise: "Em análise",
    resolvido: "Resolvidos",
};

const ROTULOS_TIPO: Record<TipoFiltroAtendimento, string> = {
    todos: "Todos os tipos",
    suporte: "Suporte",
    problema: "Problemas",
    sugestao: "Sugestões",
};

export const OPCOES_SITUACAO: OpcaoSituacao<SituacaoAtendimentoAdmin>[] = SITUACOES_ATENDIMENTO_ADMIN.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO[valor],
}));

export const OPCOES_TIPO: OpcaoSituacao<TipoFiltroAtendimento>[] = TIPOS_FILTRO_ATENDIMENTO.map((valor) => ({
    valor,
    rotulo: ROTULOS_TIPO[valor],
}));

export const OPCOES_STATUS: OpcaoSituacao<StatusAtendimento>[] = Object.values(StatusAtendimento).map((valor) => ({
    valor,
    rotulo: NOMES_STATUS_ATENDIMENTO[valor],
}));

export const STATUS_ATENDIMENTO = {
    [StatusAtendimento.RECEBIDO]: { rotulo: NOMES_STATUS_ATENDIMENTO.recebido, variante: "marca" },
    [StatusAtendimento.EM_ANALISE]: { rotulo: NOMES_STATUS_ATENDIMENTO.em_analise, variante: "alerta" },
    [StatusAtendimento.RESOLVIDO]: { rotulo: NOMES_STATUS_ATENDIMENTO.resolvido, variante: "sucesso" },
} as const;

/** Lê um filtro da URL; valor desconhecido volta para a primeira opção. */
export const lerFiltro = <Valor extends string>(valor: string | null, opcoes: readonly Valor[]): Valor => {
    return opcoes.find((opcao) => opcao === valor) ?? opcoes[0]!;
};
