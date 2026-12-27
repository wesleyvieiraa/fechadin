import { type EnderecoCep, extrairDigitos } from "@fechadin/shared";

import { useBuscarCep } from "../queries/endereco.queries";
import { extrairMensagemErro } from "../utils/alerts";

const TAMANHO_CEP = 8;
const CAMPOS = ["logradouro", "bairro", "cidade", "uf"] as const;

type FormularioEndereco = {
    lerCep: () => string;
    preencher: (campo: (typeof CAMPOS)[number], valor: string) => void;
    focar: (campo: "logradouro" | "numero") => void;
};

/** Busca o endereço assim que o CEP fica completo e preenche o formulário; se falhar, dá para digitar à mão. */
export const useEnderecoPorCep = ({ lerCep, preencher, focar }: FormularioEndereco) => {
    const { mutate, reset, isPending, error } = useBuscarCep();

    /** Rua e bairro vazios (CEP único da cidade) não apagam o que já foi digitado. */
    const preencherEndereco = (cep: string, endereco: EnderecoCep) => {
        if (lerCep() !== cep) {
            return;
        }

        for (const campo of CAMPOS) {
            if (endereco[campo]) {
                preencher(campo, endereco[campo]);
            }
        }

        focar(endereco.logradouro ? "numero" : "logradouro");
    };

    const mudarCep = (cep: string) => {
        const digitos = extrairDigitos(cep);

        reset();

        if (digitos.length === TAMANHO_CEP) {
            mutate(digitos, { onSuccess: (endereco) => preencherEndereco(cep, endereco) });
        }
    };

    return { mudarCep, buscando: isPending, mensagemErro: error ? extrairMensagemErro(error) : null };
};
