import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as ConfiguracaoController from "./configuracao.controller";

export const rotasConfiguracoes = async (app: FastifyInstance) => {
    app.get(
        "/configuracoes",
        { preHandler: exigirPermissao(PermissaoAdmin.CONFIGURACOES_VISUALIZAR) },
        ConfiguracaoController.get,
    );
    app.patch(
        "/configuracoes",
        { preHandler: exigirPermissao(PermissaoAdmin.CONFIGURACOES_EDITAR) },
        ConfiguracaoController.update,
    );
};
