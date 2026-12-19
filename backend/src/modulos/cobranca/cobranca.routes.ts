import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as CobrancaController from "./cobranca.controller";

/** Visão de todas as empresas; as ações em uma fatura ou assinatura ficam nas rotas de `/empresas`. */
export const rotasCobranca = async (app: FastifyInstance) => {
    app.post(
        "/assinaturas/list",
        { preHandler: exigirPermissao(PermissaoAdmin.ASSINATURA_VALORES) },
        CobrancaController.listarAssinaturas,
    );
    app.post(
        "/faturas/list",
        { preHandler: exigirPermissao(PermissaoAdmin.ASSINATURA_FATURAS) },
        CobrancaController.listarFaturas,
    );
};
