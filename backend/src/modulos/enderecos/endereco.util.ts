import type { EnderecoCep } from "@fechadin/shared";

import { provedorCep } from "../../integracoes/cep/cep.fabrica";
import { ErroApi } from "../../utils/erros";

/** Lança 404 quando o CEP não existe e 503 quando o serviço de CEP não responde. */
export const buscarPorCep = async (cep: string): Promise<EnderecoCep> => {
    const endereco = await provedorCep.buscar(cep).catch(() => {
        throw new ErroApi(503, "Não deu para buscar o CEP agora. Preencha o endereço abaixo.");
    });

    if (!endereco) {
        throw new ErroApi(404, "Não achamos esse CEP. Confira ou preencha o endereço abaixo.");
    }

    return endereco;
};
