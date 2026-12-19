export const PapelUsuario = {
    DONO: "dono",
    MEMBRO: "membro",
} as const;

export type PapelUsuario = (typeof PapelUsuario)[keyof typeof PapelUsuario];
