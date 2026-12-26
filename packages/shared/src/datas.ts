const FUSO_BRASILIA = "America/Sao_Paulo";

const FORMATADOR_DIA_ISO = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_BRASILIA });
const FORMATADOR_DIA = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO_BRASILIA });

/** Dia do calendário de Brasília no formato "2026-12-15". */
export const extrairDiaBrasilia = (data: Date): string => FORMATADOR_DIA_ISO.format(data);

/** Primeiro instante do dia "2026-12-15" em Brasília. */
export const obterInicioDoDiaBrasilia = (dia: string): Date => new Date(`${dia}T00:00:00.000-03:00`);

/** Último instante do dia "2026-12-15" em Brasília. */
export const obterFimDoDiaBrasilia = (dia: string): Date => new Date(`${dia}T23:59:59.999-03:00`);

/** Primeiro instante, em Brasília, do mês de `data`; `deslocamento` -1 é o mês anterior. */
export const obterInicioDoMesBrasilia = (data: Date, deslocamento = 0): Date => {
    const [ano, mes] = extrairDiaBrasilia(data).split("-").map(Number) as [number, number];
    const primeiroDia = new Date(Date.UTC(ano, mes - 1 + deslocamento, 1)).toISOString().slice(0, 10);

    return obterInicioDoDiaBrasilia(primeiroDia);
};

/** Soma meses a "2026-08-31"; sem o dia no mês de destino, cai no último dia dele. */
export const somarMeses = (dia: string, meses: number): string => {
    const [ano, mes, diaDoMes] = dia.split("-").map(Number) as [number, number, number];
    const ultimoDia = new Date(Date.UTC(ano, mes + meses, 0)).getUTCDate();

    return new Date(Date.UTC(ano, mes - 1 + meses, Math.min(diaDoMes, ultimoDia))).toISOString().slice(0, 10);
};

/** Segundos como "1:05", para contagem regressiva. */
export const formatarContagem = (segundos: number): string => {
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
};

/** Data ISO da API como "15/12/2026", no calendário de Brasília. */
export const formatarDia = (dataIso: string): string => FORMATADOR_DIA.format(new Date(dataIso));
