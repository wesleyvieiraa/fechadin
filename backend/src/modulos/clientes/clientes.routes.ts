import type { FastifyInstance } from "fastify";

import * as ClienteController from "./cliente.controller";

export const rotasClientes = async (app: FastifyInstance) => {
    app.post("/clientes", ClienteController.store);
    app.post("/clientes/list", ClienteController.list);
    app.get("/clientes/:cliente_id", ClienteController.get);
    app.patch("/clientes/:cliente_id", ClienteController.update);
    app.delete("/clientes/:cliente_id", ClienteController.destroy);
};
