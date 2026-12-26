import { ChaveFuncionalidade } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirFuncionalidade } from "../../utils/autenticacao";
import * as TemplateController from "./template.controller";

/** Modelo do orçamento da empresa da sessão. O logo é enviado pelas rotas de `/empresa/logo`. */
export const rotasTemplates = async (app: FastifyInstance) => {
    app.get("/template", TemplateController.get);
    app.patch("/template/basico", TemplateController.updateBasico);
    app.patch(
        "/template",
        { preHandler: exigirFuncionalidade(ChaveFuncionalidade.TEMPLATE_PERSONALIZADO) },
        TemplateController.update,
    );
};
