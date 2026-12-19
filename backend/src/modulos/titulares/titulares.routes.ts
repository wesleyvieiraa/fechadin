import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as PedidoTitularController from "./pedido-titular.controller";

export const rotasTitulares = async (app: FastifyInstance) => {
    const preHandler = exigirPermissao(PermissaoAdmin.TITULARES_ATENDER);

    app.post("/titulares/buscar", { preHandler }, PedidoTitularController.buscar);
    app.post("/titulares/pedidos/list", { preHandler }, PedidoTitularController.list);
    app.post("/titulares/pedidos", { preHandler }, PedidoTitularController.store);
};
