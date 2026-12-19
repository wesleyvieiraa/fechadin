import { useMutation } from "@tanstack/react-query";

import * as EnderecoCrud from "../crud/endereco.crud";

/** É uma mutação porque a busca parte da digitação e o resultado vai para o formulário. */
export const useBuscarCep = () => useMutation({ mutationFn: EnderecoCrud.getPorCep });
