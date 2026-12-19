export const FonteTemplate = {
    MODERNA: "moderna",
    CLASSICA: "classica",
    FORTE: "forte",
} as const;

export type FonteTemplate = (typeof FonteTemplate)[keyof typeof FonteTemplate];
