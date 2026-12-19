import type { FastifyInstance } from "fastify";

import * as EnderecoController from "./endereco.controller";

export const rotasEnderecos = async (app: FastifyInstance) => {
    app.get("/ceps/:cep", EnderecoController.getPorCep);
};
