import {
    type DadosModeloIa,
    type DadosTarefaIa,
    type ModeloIa,
    NomeProvedorIa,
    NOMES_PROVEDOR_IA,
    TarefaIa,
    type TarefaIaConfigurada,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

const FORMATADOR_USD = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD", maximumFractionDigits: 4 });
const FORMATADOR_USD_GRANDE = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" });
const FORMATADOR_BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 });
const FORMATADOR_BRL_GRANDE = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const FORMATADOR_INTEIRO = new Intl.NumberFormat("pt-BR");
const FORMATADOR_PTAX = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const FORMATADOR_MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

/** Abaixo de 1, com até 4 casas, porque o custo de uma chamada é uma fração de centavo. */
export const formatarUsd = (valor: number) =>
    (Math.abs(valor) < 1 ? FORMATADOR_USD : FORMATADOR_USD_GRANDE).format(valor);

const FORMATADOR_USD_EIXO = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "USD",
    maximumSignificantDigits: 3,
});

/** Marca do eixo do gráfico: frações pequenas sem arredondar para o mesmo valor. */
export const formatarUsdEixo = (valor: number) =>
    (valor < 1 ? FORMATADOR_USD_EIXO : FORMATADOR_USD_GRANDE).format(valor);

export const formatarBrl = (valor: number) =>
    (Math.abs(valor) < 1 ? FORMATADOR_BRL : FORMATADOR_BRL_GRANDE).format(valor);

export const formatarInteiro = (valor: number) => FORMATADOR_INTEIRO.format(valor);

export const formatarPtax = (valor: number) => FORMATADOR_PTAX.format(valor);

/** "2026-12" como "dezembro de 2026". */
export const formatarMes = (mes: string) => FORMATADOR_MES.format(new Date(`${mes}-01T12:00:00Z`));

/** "2026-12-15" como "15/12/2026". */
export const formatarDiaCompleto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;

/** Mês corrente no calendário do navegador, como "2026-12". */
export const obterMesAtual = (agora = new Date()) => {
    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
};

/** Áudio tem preço por minuto; os outros, por milhão de tokens. */
export const ehModeloDeAudio = (modelo: Pick<ModeloIa, "precos">) => {
    const { entrada, saida, cache, escrita_cache, minuto } = modelo.precos;

    return minuto > 0 && entrada + saida + cache + escrita_cache === 0;
};

export const OPCOES_PROVEDOR = Object.values(NomeProvedorIa).map((provedor) => ({
    valor: provedor,
    rotulo: NOMES_PROVEDOR_IA[provedor],
}));

export const valoresIniciaisModelo = (modelo?: ModeloIa): DefaultValues<DadosModeloIa> => ({
    provedor: modelo?.provedor,
    modelo: modelo?.modelo ?? "",
    ativo: modelo?.ativo ?? true,
    precos: modelo?.precos ?? { entrada: 0, saida: 0, cache: 0, escrita_cache: 0, minuto: 0 },
});

export const valoresIniciaisTarefa = (tarefa: TarefaIaConfigurada): DadosTarefaIa => ({
    modelo_primario_id: tarefa.modelo_primario_id,
    modelo_fallback_1_id: tarefa.modelo_fallback_1_id,
    modelo_fallback_2_id: tarefa.modelo_fallback_2_id,
    maximo_tokens: tarefa.maximo_tokens,
    tempo_limite_ms: tarefa.tempo_limite_ms,
});

/** Só modelos da OpenAI e sem limite de tokens na resposta. */
export const usaSoOpenai = (tarefa: TarefaIa): boolean => {
    return tarefa === TarefaIa.TRANSCRICAO || tarefa === TarefaIa.EMBEDDING;
};

/** Modelos que a tarefa aceita: só OpenAI na transcrição e no embedding. */
export const listarOpcoesModelo = (modelos: ModeloIa[], tarefa: TarefaIa) => {
    return modelos
        .filter((modelo) => !usaSoOpenai(tarefa) || modelo.provedor === NomeProvedorIa.OPENAI)
        .map((modelo) => ({
            valor: modelo.id,
            rotulo: `${modelo.modelo} (${NOMES_PROVEDOR_IA[modelo.provedor]})${modelo.ativo ? "" : " - inativo"}`,
        }));
};

export const POSICOES_CADEIA = ["Primário", "Fallback 1", "Fallback 2"] as const;

export const formatarDataHora = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
