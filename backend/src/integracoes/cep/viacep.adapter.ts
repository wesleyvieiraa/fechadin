import { UFS } from "@fechadin/shared";
import { z } from "zod";

import type { ProvedorCep } from "./cep";

const URL_BASE = "https://viacep.com.br/ws";
const TEMPO_LIMITE_MS = 4_000;

/** CEP inexistente chega com status 200 e só a chave `erro`. */
const esquemaResposta = z.union([
    z.object({ erro: z.union([z.literal(true), z.literal("true")]) }),
    z.object({ logradouro: z.string(), bairro: z.string(), localidade: z.string().min(1), uf: z.enum(UFS) }),
]);

export const provedorViaCep: ProvedorCep = {
    buscar: async (cep) => {
        const resposta = await fetch(`${URL_BASE}/${cep}/json/`, { signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });

        if (!resposta.ok) {
            throw new Error(`ViaCEP respondeu ${resposta.status}.`);
        }

        const endereco = esquemaResposta.parse(await resposta.json());

        if ("erro" in endereco) {
            return null;
        }

        const { logradouro, bairro, localidade, uf } = endereco;

        return { logradouro, bairro, cidade: localidade, uf };
    },
};
