export const NomeProvedorIa = {
    ANTHROPIC: "anthropic",
    OPENAI: "openai",
} as const;

export type NomeProvedorIa = (typeof NomeProvedorIa)[keyof typeof NomeProvedorIa];

export const NOMES_PROVEDOR_IA: Record<NomeProvedorIa, string> = {
    anthropic: "Anthropic",
    openai: "OpenAI",
};
