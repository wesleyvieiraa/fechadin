import type { Uf } from "../estados";

/** Endereço de um CEP; CEP único de cidade vem com `logradouro` e `bairro` vazios. */
export type EnderecoCep = {
    logradouro: string;
    bairro: string;
    cidade: string;
    uf: Uf;
};
