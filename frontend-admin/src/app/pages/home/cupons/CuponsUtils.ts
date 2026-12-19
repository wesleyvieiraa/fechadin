import {
    CicloAssinatura,
    type Cupom,
    type DadosCupom,
    formatarDia,
    NOMES_CICLO_ASSINATURA,
    NOMES_TIPO_DESCONTO,
    SITUACOES_CUPOM,
    type SituacaoCupom,
    TipoDesconto,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

import type { OpcaoSituacao } from "../../../components/FiltroSituacao";

const ROTULOS_SITUACAO: Record<SituacaoCupom | "todas", string> = {
    todas: "Todos",
    ativo: "Ativos",
    vencido: "Vencidos",
    esgotado: "Esgotados",
    desativado: "Desativados",
};

export const OPCOES_SITUACAO: OpcaoSituacao<SituacaoCupom | "todas">[] = SITUACOES_CUPOM.map((valor) => ({
    valor,
    rotulo: ROTULOS_SITUACAO[valor],
}));

export const CARIMBOS_SITUACAO: Record<
    SituacaoCupom,
    { rotulo: string; variante: "sucesso" | "alerta" | "marca" | "neutro" }
> = {
    ativo: { rotulo: "Ativo", variante: "sucesso" },
    vencido: { rotulo: "Vencido", variante: "alerta" },
    esgotado: { rotulo: "Esgotado", variante: "marca" },
    desativado: { rotulo: "Desativado", variante: "neutro" },
};

export const OPCOES_TIPO_DESCONTO = Object.values(TipoDesconto).map((valor) => ({
    valor,
    rotulo: NOMES_TIPO_DESCONTO[valor],
}));

export const OPCOES_CICLO = Object.values(CicloAssinatura).map((valor) => ({
    valor,
    rotulo: `Só ${NOMES_CICLO_ASSINATURA[valor].toLowerCase()}`,
}));

/** Lê a situação da URL; valor desconhecido volta para "todas". */
export const lerSituacao = (valor: string | null): SituacaoCupom | "todas" => {
    return SITUACOES_CUPOM.find((situacao) => situacao === valor) ?? "todas";
};

export const valoresIniciais = (cupom?: Cupom): DefaultValues<DadosCupom> => ({
    codigo: cupom?.codigo ?? "",
    descricao: cupom?.descricao ?? "",
    tipo_desconto: cupom?.tipo_desconto ?? TipoDesconto.PERCENTUAL,
    valor_desconto: cupom?.valor_desconto,
    quantidade_faturas: cupom ? cupom.quantidade_faturas : 1,
    valido_ate: cupom?.valido_ate ?? "",
    limite_usos: cupom?.limite_usos ?? null,
    plano_ids: cupom?.plano_ids ?? [],
    ciclo: cupom?.ciclo ?? null,
});

/** "12" ou, com limite, "12 de 50". */
export const descreverUsos = ({ usos, limite_usos }: Pick<Cupom, "usos" | "limite_usos">): string => {
    return limite_usos === null ? String(usos) : `${usos} de ${limite_usos}`;
};

export const descreverValidade = ({ valido_ate }: Pick<Cupom, "valido_ate">): string => {
    return valido_ate ? `Até ${formatarDia(`${valido_ate}T12:00:00-03:00`)}` : "Sem prazo";
};

/** Planos e ciclo aceitos, com os nomes dos planos já carregados. */
export const descreverRestricoes = (
    { plano_ids, ciclo }: Pick<Cupom, "plano_ids" | "ciclo">,
    nomesPlanos: Map<string, string>,
): string => {
    const planos = plano_ids.length
        ? plano_ids.map((planoId) => nomesPlanos.get(planoId) ?? "Plano arquivado").join(", ")
        : "Todos os planos";

    return `${planos} - ${ciclo ? NOMES_CICLO_ASSINATURA[ciclo].toLowerCase() : "mensal e anual"}`;
};
