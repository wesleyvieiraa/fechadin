import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as CambioController from "../cambio/cambio.controller";
import * as AlertaGastoIaController from "./alerta-gasto-ia.controller";
import * as CustoIaController from "./custo-ia.controller";
import * as ModeloIaController from "./modelo-ia.controller";
import * as TarefaIaController from "./tarefa-ia.controller";

export const rotasIa = async (app: FastifyInstance) => {
    const visualizar = { preHandler: exigirPermissao(PermissaoAdmin.IA_VISUALIZAR) };
    const editar = { preHandler: exigirPermissao(PermissaoAdmin.IA_EDITAR) };
    const custos = { preHandler: exigirPermissao(PermissaoAdmin.IA_CUSTOS) };

    app.get("/ia/modelos", visualizar, ModeloIaController.list);
    app.post("/ia/modelos", editar, ModeloIaController.store);
    app.patch("/ia/modelos/:modelo_id", editar, ModeloIaController.update);

    app.get("/ia/tarefas", visualizar, TarefaIaController.list);
    app.patch("/ia/tarefas/:tarefa", editar, TarefaIaController.update);
    app.get("/ia/tarefas/:tarefa/prompts", visualizar, TarefaIaController.listPrompts);
    app.post("/ia/tarefas/:tarefa/prompts", editar, TarefaIaController.storePrompt);
    app.post("/ia/tarefas/:tarefa/prompts/:versao/ativar", editar, TarefaIaController.ativarPrompt);

    app.get("/ia/cambio", visualizar, CambioController.get);
    app.patch("/ia/cambio", editar, CambioController.update);

    app.post("/ia/custos", custos, CustoIaController.relatorio);
    app.get("/ia/alertas", custos, AlertaGastoIaController.get);
    app.patch("/ia/alertas", editar, AlertaGastoIaController.update);
};
