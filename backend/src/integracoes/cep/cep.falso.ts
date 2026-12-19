import type { EnderecoCep } from "@fechadin/shared";

import type { ProvedorCep } from "./cep";

export const CEP_FORA_DO_AR = "99999999";

/** CEPs que o falso conhece; os testes acrescentam os que precisarem. */
export const enderecosCep = new Map<string, EnderecoCep>([
    ["84010000", { logradouro: "Rua das Flores", bairro: "Centro", cidade: "Ponta Grossa", uf: "PR" }],
]);

export const provedorCepFalso: ProvedorCep = {
    buscar: async (cep) => {
        if (cep === CEP_FORA_DO_AR) {
            throw new Error("Serviço de CEP fora do ar.");
        }

        return enderecosCep.get(cep) ?? null;
    },
};
