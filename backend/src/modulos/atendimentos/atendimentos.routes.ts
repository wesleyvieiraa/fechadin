import { MAXIMO_ANEXOS_ATENDIMENTO, PermissaoAdmin, TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as AtendimentoAdminController from "./atendimento-admin.controller";
import * as AtendimentoController from "./atendimento.controller";

const FOLGA_TEXTO_BYTES = 64 * 1024;

/** Os anexos vão em base64 dentro do JSON, que ocupa 4/3 do tamanho do arquivo. */
const LIMITE_CORPO_BYTES =
    Math.ceil((MAXIMO_ANEXOS_ATENDIMENTO * TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES * 4) / 3) + FOLGA_TEXTO_BYTES;

/** Atendimentos da empresa da sessão, em `/web`. */
export const rotasAtendimentos = async (app: FastifyInstance) => {
    const comAnexos = { bodyLimit: LIMITE_CORPO_BYTES };

    app.post("/atendimentos", comAnexos, AtendimentoController.store);
    app.post("/atendimentos/list", AtendimentoController.list);
    app.get("/atendimentos/resumo", AtendimentoController.getResumo);
    app.get("/atendimentos/:atendimento_id", AtendimentoController.get);
    app.post("/atendimentos/:atendimento_id/mensagens", comAnexos, AtendimentoController.responder);
    app.post("/atendimentos/:atendimento_id/marcar-lido", AtendimentoController.marcarLido);
};

/** Atendimentos de todas as empresas, em `/admin`. */
export const rotasAtendimentosAdmin = async (app: FastifyInstance) => {
    const visualizar = { preHandler: exigirPermissao(PermissaoAdmin.ATENDIMENTOS_VISUALIZAR) };
    const responder = { preHandler: exigirPermissao(PermissaoAdmin.ATENDIMENTOS_RESPONDER) };

    app.post("/atendimentos/list", visualizar, AtendimentoAdminController.list);
    app.get("/atendimentos/:atendimento_id", visualizar, AtendimentoAdminController.get);
    app.patch("/atendimentos/:atendimento_id", responder, AtendimentoAdminController.update);
    app.post("/atendimentos/:atendimento_id/mensagens", responder, AtendimentoAdminController.responder);
};
