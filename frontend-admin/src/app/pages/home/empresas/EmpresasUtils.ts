import {
    ChaveFuncionalidade,
    type Empresa,
    type EmpresaDetalhada,
    extrairDiaBrasilia,
    type Fatura,
    formatarCentavos,
    formatarDia,
    LimiteFuncionalidade,
    obterInicioDoDiaBrasilia,
    StatusAssinatura,
    StatusFatura,
} from "@fechadin/shared";

export const VARIANTES_STATUS = {
    em_teste: "marca",
    ativa: "sucesso",
    em_atraso: "alerta",
    bloqueada: "erro",
    cancelada: "neutro",
} as const satisfies Record<StatusAssinatura, string>;

const CARIMBOS_FATURA = {
    [StatusFatura.PENDENTE]: { rotulo: "Em aberto", variante: "neutro" },
    [StatusFatura.PAGA]: { rotulo: "Paga", variante: "sucesso" },
    [StatusFatura.CANCELADA]: { rotulo: "Cancelada", variante: "neutro" },
    [StatusFatura.ESTORNADA]: { rotulo: "Estornada", variante: "alerta" },
} as const;

/** Fatura em aberto depois do vencimento aparece como vencida. */
export const obterCarimboFatura = ({ status, vencimento }: Fatura) => {
    return status === StatusFatura.PENDENTE && vencimento < extrairDiaBrasilia(new Date())
        ? ({ rotulo: "Vencida", variante: "erro" } as const)
        : CARIMBOS_FATURA[status];
};

/** Dia do calendário, "2026-12-16", como "16/12/2026". */
export const formatarVencimento = (dia: string): string => formatarDia(obterInicioDoDiaBrasilia(dia).toISOString());

export const CHAVES_FUNCIONALIDADE = Object.values(ChaveFuncionalidade);
export const CHAVES_LIMITE = Object.values(LimiteFuncionalidade);

export const descreverFimTeste = (empresa: Empresa): string => {
    if (!empresa.teste_termina_em || !empresa.pode_alterar_teste) {
        return "-";
    }

    const dia = formatarDia(empresa.teste_termina_em);

    return new Date(empresa.teste_termina_em) < new Date() ? `${dia} (terminou)` : dia;
};

/** Até quando o acesso vale e o que acontece depois, em uma frase. */
export const descreverPrazo = ({ assinatura, pode_alterar_teste }: EmpresaDetalhada): string => {
    const { status, acesso_ate, bloqueio_em, cancelada_em, cortesia, renova, plano } = assinatura;

    if (!acesso_ate) {
        return cortesia ? "Sem prazo, até ser encerrada" : plano.gratuito ? "Sem prazo" : "-";
    }

    const dia = formatarDia(acesso_ate);
    const terminou = new Date(acesso_ate) < new Date();

    if (cortesia || cancelada_em) {
        return `Até ${dia}, depois vai para o Grátis`;
    }

    if (status === StatusAssinatura.EM_TESTE) {
        return terminou ? `Teste terminou em ${dia}` : `Teste até ${dia}${renova ? ", depois começa a cobrança" : ""}`;
    }

    if (status === StatusAssinatura.EM_ATRASO) {
        return `Venceu em ${dia}${bloqueio_em ? `, para em ${formatarDia(bloqueio_em)}` : ""}`;
    }

    if (status === StatusAssinatura.BLOQUEADA) {
        return `${pode_alterar_teste ? "Teste terminou" : "Venceu"} em ${dia}`;
    }

    return `Pago até ${dia}`;
};

export const descreverPreco = ({ valores, assinatura }: EmpresaDetalhada): string | null => {
    if (!valores) {
        return null;
    }

    const { preco_plano_centavos, preco_personalizado_centavos } = valores;

    if (assinatura.cortesia) {
        return "Sem cobrança";
    }

    if (preco_personalizado_centavos !== null) {
        return `${formatarCentavos(preco_personalizado_centavos)} por mês (no plano, ${formatarCentavos(preco_plano_centavos)})`;
    }

    return assinatura.plano.gratuito ? "Grátis" : `${formatarCentavos(preco_plano_centavos)} por mês`;
};

export const descreverUso = (usados: number, limite: number | null): string => {
    return limite === null ? `${usados}, sem limite` : `${usados} de ${limite}`;
};

export const descreverLimite = (limite: number | null): string => (limite === null ? "sem limite" : `${limite}`);

const PERIODOS_LIMITE: Record<LimiteFuncionalidade, string> = {
    orcamentos_por_dia: "por dia",
    orcamentos_por_mes: "por mês",
};

/** Limite com o período, ex.: "3 por dia". */
export const descreverLimiteComPeriodo = (chave: LimiteFuncionalidade, limite: number | null): string => {
    return limite === null ? descreverLimite(limite) : `${limite} ${PERIODOS_LIMITE[chave]}`;
};
