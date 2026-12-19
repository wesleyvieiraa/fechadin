const FORMATADOR_DATA_HORA = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Data ISO da API no fuso do navegador: "15/12/2026, 14:30". */
export const formatarDataHora = (dataIso: string): string => FORMATADOR_DATA_HORA.format(new Date(dataIso));
