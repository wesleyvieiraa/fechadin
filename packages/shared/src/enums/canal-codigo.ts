/** Por onde chega um código de verificação. */
export const CanalCodigo = {
    EMAIL: "email",
    WHATSAPP: "whatsapp",
} as const;

export type CanalCodigo = (typeof CanalCodigo)[keyof typeof CanalCodigo];
