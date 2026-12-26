export const RamoAtividade = {
    REFORMAS: "reformas",
    MARCENARIA: "marcenaria",
    ELETRICA: "eletrica",
    HIDRAULICA: "hidraulica",
    PINTURA: "pintura",
    SERRALHERIA: "serralheria",
    VIDRACARIA: "vidracaria",
    GESSO: "gesso",
    CLIMATIZACAO: "climatizacao",
    JARDINAGEM: "jardinagem",
    LIMPEZA: "limpeza",
    OUTRO: "outro",
} as const;

export type RamoAtividade = (typeof RamoAtividade)[keyof typeof RamoAtividade];

export const NOMES_RAMO_ATIVIDADE: Record<RamoAtividade, string> = {
    reformas: "Reformas em geral",
    marcenaria: "Marcenaria",
    eletrica: "Elétrica",
    hidraulica: "Hidráulica",
    pintura: "Pintura",
    serralheria: "Serralheria",
    vidracaria: "Vidraçaria",
    gesso: "Gesso e drywall",
    climatizacao: "Ar-condicionado e refrigeração",
    jardinagem: "Jardinagem e paisagismo",
    limpeza: "Limpeza",
    outro: "Outro",
};

/** Opções dos formulários, na ordem da lista; a "outro" convida a escrever o ramo. */
export const OPCOES_RAMO_ATIVIDADE = Object.values(RamoAtividade).map((valor) => ({
    valor,
    rotulo: valor === RamoAtividade.OUTRO ? "Outro (escreva o seu)" : NOMES_RAMO_ATIVIDADE[valor],
}));
