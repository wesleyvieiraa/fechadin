import type { EnderecoCep } from "@fechadin/shared";

export type ProvedorCep = {
    /** Recebe só os dígitos. `null` quando o CEP não existe; lança erro quando o serviço falha ou demora. */
    buscar: (cep: string) => Promise<EnderecoCep | null>;
};
