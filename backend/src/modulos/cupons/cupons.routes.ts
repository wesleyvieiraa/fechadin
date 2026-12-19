import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as CupomController from "./cupom.controller";

export const rotasCupons = async (app: FastifyInstance) => {
    const visualizar = { preHandler: exigirPermissao(PermissaoAdmin.CUPONS_VISUALIZAR) };
    const criar = { preHandler: exigirPermissao(PermissaoAdmin.CUPONS_CRIAR) };
    const editar = { preHandler: exigirPermissao(PermissaoAdmin.CUPONS_EDITAR) };
    const excluir = { preHandler: exigirPermissao(PermissaoAdmin.CUPONS_EXCLUIR) };

    app.post("/cupons/list", visualizar, CupomController.list);
    app.get("/cupons/:cupom_id", visualizar, CupomController.get);
    app.post("/cupons/:cupom_id/usos/list", visualizar, CupomController.listarUsos);
    app.post("/cupons", criar, CupomController.store);
    app.patch("/cupons/:cupom_id", editar, CupomController.update);
    app.post("/cupons/:cupom_id/ativar", editar, CupomController.ativar);
    app.post("/cupons/:cupom_id/desativar", editar, CupomController.desativar);
    app.delete("/cupons/:cupom_id", excluir, CupomController.destroy);
};
