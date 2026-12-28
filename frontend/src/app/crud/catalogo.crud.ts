import type {
    DadosImportacaoCatalogo,
    DadosItemCatalogo,
    FiltrosCatalogo,
    ItemCatalogo,
    LeituraTabela,
    PaginaResultado,
    ResultadoImportacao,
} from "@fechadin/shared";

import { api } from "./api";

export const getLista = async (filtros: FiltrosCatalogo) => {
    const resposta = await api.post<PaginaResultado<ItemCatalogo>>("/catalogo-itens/list", filtros);

    return resposta.data;
};

export const create = async (dados: DadosItemCatalogo) => {
    const resposta = await api.post<ItemCatalogo>("/catalogo-itens", dados);

    return resposta.data;
};

export const update = async (itemId: string, dados: DadosItemCatalogo) => {
    const resposta = await api.patch<ItemCatalogo>(`/catalogo-itens/${itemId}`, dados);

    return resposta.data;
};

export const destroy = async (itemId: string) => {
    await api.delete(`/catalogo-itens/${itemId}`);
};

/** O arquivo é o próprio corpo da requisição; o tipo é sempre o genérico, e a API o descobre pelo conteúdo. */
export const lerTabela = async (arquivo: File) => {
    const resposta = await api.post<LeituraTabela>("/catalogo-itens/ler-tabela", arquivo, {
        headers: { "Content-Type": "application/octet-stream" },
    });

    return resposta.data;
};

export const importar = async (dados: DadosImportacaoCatalogo) => {
    const resposta = await api.post<ResultadoImportacao>("/catalogo-itens/importar", dados);

    return resposta.data;
};
