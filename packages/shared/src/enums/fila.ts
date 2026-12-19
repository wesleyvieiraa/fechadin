/** Filas do BullMQ, uma por tipo de trabalho. */
export const NomeFila = {
    ENTRADA: "entrada",
    MIDIA: "midia",
    IA: "ia",
    PDF: "pdf",
    SAIDA: "saida",
    PAGAMENTOS: "pagamentos",
    AGENDADOS: "agendados",
} as const;

export type NomeFila = (typeof NomeFila)[keyof typeof NomeFila];

export const NOMES_FILA: NomeFila[] = Object.values(NomeFila);
