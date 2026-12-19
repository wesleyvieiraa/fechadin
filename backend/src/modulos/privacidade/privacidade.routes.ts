import { PapelUsuario } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPapelUsuario } from "../../utils/autenticacao";
import * as PrivacidadeController from "./privacidade.controller";

export const rotasPrivacidade = async (app: FastifyInstance) => {
    app.addHook("preHandler", exigirPapelUsuario(PapelUsuario.DONO));

    app.get("/privacidade/exportacao", PrivacidadeController.exportar);
    app.post("/privacidade/excluir-conta", PrivacidadeController.excluirConta);
};

/** Aceite dos documentos: vale para todo usuário, não só para o dono. */
export const rotasDocumentos = async (app: FastifyInstance) => {
    app.post("/documentos/aceitar", PrivacidadeController.aceitarDocumentos);
};
