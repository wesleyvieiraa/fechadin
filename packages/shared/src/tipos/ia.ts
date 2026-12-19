import type { NomeProvedorIa } from "../enums/provedor-ia";
import type { TarefaIa } from "../enums/tarefa-ia";
import type { PrecosModeloIa } from "../esquemas/ia";

export type ModeloIa = {
    id: string;
    provedor: NomeProvedorIa;
    modelo: string;
    ativo: boolean;
    precos: PrecosModeloIa;
    /** Tarefas que têm o modelo na cadeia. */
    tarefas: TarefaIa[];
    atualizado_em: string;
};

export type TarefaIaConfigurada = {
    tarefa: TarefaIa;
    modelo_primario_id: string;
    modelo_fallback_1_id: string | null;
    modelo_fallback_2_id: string | null;
    maximo_tokens: number;
    tempo_limite_ms: number;
    /** Versão de prompt em uso. */
    prompt_versao: number;
    atualizado_em: string;
};

export type PromptIa = {
    versao: number;
    texto: string;
    /** `true` na versão que a tarefa usa. */
    ativo: boolean;
    criado_em: string;
};

export type CotacaoDolar = {
    /** "2026-12-15". */
    dia: string;
    venda: number;
};

export type CambioIa = {
    fator_cambio: number;
    /** Mais recentes primeiro. */
    cotacoes: CotacaoDolar[];
};

/** Custo em US$ e em R$; o em reais fica fora das tentativas sem cotação sincronizada. */
type CustoIa = {
    custo_usd: number;
    custo_brl: number;
};

export type CustoIaPorDia = CustoIa & { dia: string };

export type CustoIaPorTarefa = CustoIa & {
    tarefa: TarefaIa;
    tentativas: number;
    /** Execuções resolvidas por um fallback ÷ execuções com sucesso, em %; `null` sem nenhum sucesso. */
    taxa_fallback: number | null;
    latencia_media_ms: number;
};

export type CustoIaPorModelo = CustoIa & {
    provedor: NomeProvedorIa;
    modelo: string;
    tentativas: number;
    erros: number;
    latencia_media_ms: number;
};

export type CustoIaPorProvedor = CustoIa & { provedor: NomeProvedorIa; tentativas: number };

export type CustoIaPorEmpresa = CustoIa & {
    empresa_id: string;
    nome: string;
    plano: string | null;
    /** Mensalidade do plano: preço personalizado se houver; zero em cortesia ou sem assinatura. */
    mensalidade_centavos: number;
    orcamentos: number;
    /** Mensalidade menos o custo em R$. */
    margem_brl: number;
};

export type CustoIaPorOrcamento = CustoIa & {
    orcamento_id: string;
    numero: number;
    empresa_id: string;
    empresa: string;
    tentativas: number;
    /** Tentativas que passaram para o modelo seguinte da cadeia. */
    fallbacks: number;
    /** PTAX de venda do dia do uso; `null` quando nenhuma tentativa tinha cotação. */
    ptax: number | null;
    ptax_dia: string | null;
    ultimo_uso_em: string;
};

export type RelatorioCustosIa = {
    mes: string;
    totais: CustoIa & {
        tentativas: number;
        erros: number;
        /** Tentativas sem cotação do dólar, cujo custo em R$ ficou vazio. */
        sem_cotacao: number;
        orcamentos: number;
    };
    por_dia: CustoIaPorDia[];
    por_tarefa: CustoIaPorTarefa[];
    por_modelo: CustoIaPorModelo[];
    por_provedor: CustoIaPorProvedor[];
    /** As de maior custo, até 50. */
    por_empresa: CustoIaPorEmpresa[];
    /** Os 50 orçamentos com uso de IA mais recente no mês. */
    por_orcamento: CustoIaPorOrcamento[];
};
