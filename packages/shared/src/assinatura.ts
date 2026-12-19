import { CicloAssinatura } from "./enums/ciclo-assinatura";

/** Mensalidades cobradas na assinatura anual. */
export const MESES_COBRADOS_ANUAL = 10;

export const PACOTE_EXTRA = { orcamentos: 20, preco_centavos: 990 } as const;

const MESES_POR_CICLO: Record<CicloAssinatura, number> = { mensal: 1, anual: 12 };
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

const converterDia = (dia: string): number => Date.parse(`${dia}T00:00:00Z`);
const formatarDiaIso = (milissegundos: number): string => new Date(milissegundos).toISOString().slice(0, 10);

/** Valor de um ciclo inteiro a partir do preço mensal. */
export const calcularPrecoCiclo = (precoMensalCentavos: number, ciclo: CicloAssinatura): number => {
    return ciclo === CicloAssinatura.ANUAL ? precoMensalCentavos * MESES_COBRADOS_ANUAL : precoMensalCentavos;
};

/** Quanto a assinatura rende por mês: a anual entra por 1/12 do valor cobrado. */
export const calcularMensalidade = (precoMensalCentavos: number, ciclo: CicloAssinatura): number => {
    return Math.round(calcularPrecoCiclo(precoMensalCentavos, ciclo) / MESES_POR_CICLO[ciclo]);
};

/** Soma dias a um dia do calendário ("2026-12-16"). */
export const somarDias = (dia: string, dias: number): string => {
    return formatarDiaIso(converterDia(dia) + dias * MILISSEGUNDOS_POR_DIA);
};

/** Dias de `inicio` até `fim`, sem contar o último. */
export const contarDias = (inicio: string, fim: string): number => {
    return Math.round((converterDia(fim) - converterDia(inicio)) / MILISSEGUNDOS_POR_DIA);
};

/** Mesmo dia depois de `quantidade` ciclos; em mês mais curto, o último dia dele. */
export const somarCiclos = (dia: string, ciclo: CicloAssinatura, quantidade = 1): string => {
    const [ano, mes, diaDoMes] = dia.split("-").map(Number) as [number, number, number];
    const mesDestino = mes - 1 + MESES_POR_CICLO[ciclo] * quantidade;
    const ultimoDia = new Date(Date.UTC(ano, mesDestino + 1, 0)).getUTCDate();

    return formatarDiaIso(Date.UTC(ano, mesDestino, Math.min(diaDoMes, ultimoDia)));
};
