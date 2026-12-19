import { NomeProvedorIa } from "@fechadin/shared";

import { env } from "../../config/env";
import { criarProvedorAnthropic, criarProvedorOpenai } from "./ai-sdk.adapter";
import type { ProvedorIa } from "./ia";
import { provedorIaFalso } from "./ia.falso";

const criarProvedor = (chave: string, criar: (chave: string) => ProvedorIa): ProvedorIa | null => {
    if (env.NODE_ENV === "test") {
        return provedorIaFalso;
    }

    return chave ? criar(chave) : null;
};

/** `null` no provedor sem chave: os modelos dele são pulados. */
export const provedoresIa: Record<NomeProvedorIa, ProvedorIa | null> = {
    [NomeProvedorIa.ANTHROPIC]: criarProvedor(env.ANTHROPIC_API_KEY, criarProvedorAnthropic),
    [NomeProvedorIa.OPENAI]: criarProvedor(env.OPENAI_API_KEY, criarProvedorOpenai),
};
