import { ChaveFuncionalidade, TAMANHO_MAXIMO_TABELA_BYTES } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirFuncionalidade } from "../../utils/autenticacao";
import * as CatalogoController from "./catalogo.controller";

const LIMITE_IMPORTACAO_BYTES = 3 * 1024 * 1024;

/** Todas respondem 403 quando o plano da empresa não tem o catálogo. */
export const rotasCatalogo = async (app: FastifyInstance) => {
    app.addHook("preHandler", exigirFuncionalidade(ChaveFuncionalidade.CATALOGO_IA));

    app.addContentTypeParser(
        "application/octet-stream",
        { parseAs: "buffer", bodyLimit: TAMANHO_MAXIMO_TABELA_BYTES },
        async (_request: unknown, conteudo: Buffer) => conteudo,
    );

    app.post("/catalogo-itens", CatalogoController.store);
    app.post("/catalogo-itens/list", CatalogoController.list);
    app.post("/catalogo-itens/ler-tabela", { bodyLimit: TAMANHO_MAXIMO_TABELA_BYTES }, CatalogoController.lerTabela);
    app.post("/catalogo-itens/importar", { bodyLimit: LIMITE_IMPORTACAO_BYTES }, CatalogoController.importar);
    app.patch("/catalogo-itens/:catalogo_item_id", CatalogoController.update);
    app.delete("/catalogo-itens/:catalogo_item_id", CatalogoController.destroy);
};
