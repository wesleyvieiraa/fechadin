import { z } from "zod";

import { MAXIMO_ITENS_IMPORTACAO } from "../constantes";
import { esquemaFiltrosListagem } from "./listagem";
import { esquemaItemOrcamento } from "./orcamento";

const { unidade, valor_unitario_centavos } = esquemaItemOrcamento.shape;

export const esquemaItemCatalogo = z.object({
    nome: z.string().trim().min(1, "Informe o nome do item.").max(200, "Use até 200 caracteres no nome."),
    descricao: z.string().trim().max(500, "Use até 500 caracteres na descrição."),
    /** Vazia quando o preço vale pelo item inteiro. */
    unidade,
    preco_centavos: valor_unitario_centavos,
});

export type DadosItemCatalogo = z.infer<typeof esquemaItemCatalogo>;

/** A busca vale para o nome e a descrição. */
export const esquemaFiltrosCatalogo = esquemaFiltrosListagem;

export type FiltrosCatalogo = z.infer<typeof esquemaFiltrosCatalogo>;

export const esquemaImportacaoCatalogo = z.object({
    itens: z
        .array(
            esquemaItemCatalogo.extend({
                /** Preço do catálogo mostrado na conferência; `null` quando o item apareceu como novo. */
                preco_atual_centavos: z.number().int().nonnegative().nullable(),
            }),
        )
        .min(1, "Escolha pelo menos um item.")
        .max(MAXIMO_ITENS_IMPORTACAO, `Guarde até ${MAXIMO_ITENS_IMPORTACAO} itens por vez.`),
});

export type DadosImportacaoCatalogo = z.infer<typeof esquemaImportacaoCatalogo>;
