import type {
    CostumePagamento,
    DadosAtivarRecebimento,
    DadosTransferencia,
    FiltrosTransferencias,
    ListaTransferencias,
    Recebimento,
} from "@fechadin/shared";

import { api } from "./api";

/** `pode_cobrar` diz se a empresa já recebe pelo link; `costume` é `null` sem orçamentos anteriores. */
export type RetornoCostume = { costume: CostumePagamento | null; pode_cobrar: boolean };

export const get = async () => {
    const resposta = await api.get<Recebimento>("/recebimentos");

    return resposta.data;
};

export const getCostume = async () => {
    const resposta = await api.get<RetornoCostume>("/recebimentos/costume");

    return resposta.data;
};

export const ativar = async (dados: DadosAtivarRecebimento) => {
    const resposta = await api.post<Recebimento>("/recebimentos/ativar", dados);

    return resposta.data;
};

export const transferir = async (dados: DadosTransferencia) => {
    const resposta = await api.post<Recebimento>("/recebimentos/transferencias", dados);

    return resposta.data;
};

export const getTransferencias = async (filtros: FiltrosTransferencias) => {
    const resposta = await api.post<ListaTransferencias>("/recebimentos/transferencias/list", filtros);

    return resposta.data;
};
