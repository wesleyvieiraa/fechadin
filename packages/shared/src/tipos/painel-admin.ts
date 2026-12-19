/** Um dia do calendário de Brasília no painel do admin. */
export type DiaPainelAdmin = {
    dia: string;
    cadastros: number;
    /** Orçamentos que tiveram a primeira versão gerada no dia. */
    orcamentos: number;
};

/** Indicadores do admin, devolvidos por `GET /admin/painel`; o mês é o corrente, em Brasília. */
export type PainelAdmin = {
    /** Mensalidades das assinaturas pagas, ativas ou em atraso, sem cortesia; a anual entra por 1/12. */
    mrr_centavos: number;
    /** Assinaturas que entram no MRR. */
    assinantes_ativos: number;
    em_teste: number;
    em_cortesia: number;
    cadastros_mes: number;
    cadastros_total: number;
    /** Assinaturas que já pagaram e estão em atraso ou bloqueadas por falta de pagamento. */
    inadimplencia: {
        quantidade: number;
        /** Sobre os assinantes ativos somados aos bloqueados; `null` sem nenhum. */
        percentual: number | null;
        mrr_em_risco_centavos: number;
    };
    /** Testes que terminaram no mês e quantos deles já têm pagamento de assinatura. */
    conversao: {
        testes_encerrados: number;
        convertidos: number;
        percentual: number | null;
    };
    /** Cancelamentos pedidos no mês e ainda não desfeitos. */
    cancelamentos: {
        quantidade: number;
        mrr_perdido_centavos: number;
    };
    /** Custo em R$ de todas as chamadas de IA do mês. */
    custo_ia_brl: number;
    /** Os últimos 30 dias, até hoje, sem lacunas. */
    por_dia: DiaPainelAdmin[];
};
