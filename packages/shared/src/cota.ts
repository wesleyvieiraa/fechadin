type CotaOrcamentos = {
    orcamentos_por_dia: number | null;
    orcamentos_por_mes: number | null;
};

const descreverQuantidade = (quantidade: number) => {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "orçamento" : "orçamentos"}`;
};

/** Ex.: "3 orçamentos por dia", "60 orçamentos por mês" ou "3 orçamentos por dia, até 60 por mês". */
export const descreverCota = ({ orcamentos_por_dia, orcamentos_por_mes }: CotaOrcamentos): string => {
    if (orcamentos_por_dia === null) {
        return orcamentos_por_mes === null ? "Sem limite" : `${descreverQuantidade(orcamentos_por_mes)} por mês`;
    }

    const cotaDiaria = `${descreverQuantidade(orcamentos_por_dia)} por dia`;

    return orcamentos_por_mes === null
        ? cotaDiaria
        : `${cotaDiaria}, até ${orcamentos_por_mes.toLocaleString("pt-BR")} por mês`;
};
