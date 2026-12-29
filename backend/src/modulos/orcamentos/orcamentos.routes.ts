import type { FastifyInstance } from "fastify";

import * as OrcamentoController from "./orcamento.controller";

export const rotasOrcamentos = async (app: FastifyInstance) => {
    app.post("/orcamentos", OrcamentoController.store);
    app.post("/orcamentos/list", OrcamentoController.list);
    app.get("/orcamentos/:orcamento_id", OrcamentoController.get);
    app.patch("/orcamentos/:orcamento_id", OrcamentoController.update);
    app.post("/orcamentos/:orcamento_id/gerar-pdf", OrcamentoController.gerarPdf);
    app.post("/orcamentos/:orcamento_id/enviar", OrcamentoController.enviar);
    app.post("/orcamentos/:orcamento_id/cobrar-etapa", OrcamentoController.cobrarEtapa);
    app.post("/orcamentos/:orcamento_id/conferir-pagamento", OrcamentoController.conferirPagamento);
};
