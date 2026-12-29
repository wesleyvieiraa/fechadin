import type { FastifyInstance } from "fastify";

import * as OrcamentoPublicoController from "./orcamento-publico.controller";

export const rotasOrcamentosPublicos = async (app: FastifyInstance) => {
    app.get("/orcamentos/:token", OrcamentoPublicoController.get);
    app.post("/orcamentos/:token/visualizar", OrcamentoPublicoController.visualizar);
    app.post("/orcamentos/:token/aprovar", OrcamentoPublicoController.aprovar);
    app.get("/orcamentos/:token/pagamento", OrcamentoPublicoController.listarOpcoesPagamento);
    app.post("/orcamentos/:token/pagamento", OrcamentoPublicoController.pagar);
    app.post("/orcamentos/:token/pagamento/conferir", OrcamentoPublicoController.conferirPagamento);
    app.post("/orcamentos/:token/pedir-alteracao", OrcamentoPublicoController.pedirAlteracao);
};
