import { PapelUsuario } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPapelUsuario } from "../../utils/autenticacao";
import * as RecebimentoController from "./recebimento.controller";

export const rotasRecebimentos = async (app: FastifyInstance) => {
    const soDono = { preHandler: exigirPapelUsuario(PapelUsuario.DONO) };

    app.get("/recebimentos/costume", RecebimentoController.buscarCostume);
    app.get("/recebimentos", soDono, RecebimentoController.get);
    app.post("/recebimentos/ativar", soDono, RecebimentoController.ativar);
    app.post("/recebimentos/transferencias", soDono, RecebimentoController.transferir);
    app.post("/recebimentos/transferencias/list", soDono, RecebimentoController.listarTransferencias);
};
