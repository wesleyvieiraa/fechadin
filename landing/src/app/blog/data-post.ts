const FORMATADOR = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});

/** "2026-12-18" → "18 de dezembro de 2026". */
export const formatarDataPost = (data: string) => FORMATADOR.format(new Date(`${data}T00:00:00Z`));
