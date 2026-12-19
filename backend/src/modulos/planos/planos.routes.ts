import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as PlanoController from "./plano.controller";

export const rotasPlanos = async (app: FastifyInstance) => {
    const visualizar = { preHandler: exigirPermissao(PermissaoAdmin.PLANOS_VISUALIZAR) };
    const criar = { preHandler: exigirPermissao(PermissaoAdmin.PLANOS_CRIAR) };
    const editar = { preHandler: exigirPermissao(PermissaoAdmin.PLANOS_EDITAR) };
    const arquivar = { preHandler: exigirPermissao(PermissaoAdmin.PLANOS_ARQUIVAR) };

    app.post("/planos/list", visualizar, PlanoController.list);
    app.get("/planos/:plano_id", visualizar, PlanoController.get);
    app.post("/planos", criar, PlanoController.store);
    app.patch("/planos/:plano_id", editar, PlanoController.update);
    app.post("/planos/:plano_id/arquivar", arquivar, PlanoController.arquivar);
    app.post("/planos/:plano_id/desarquivar", arquivar, PlanoController.desarquivar);
};
