import { PapelUsuario } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPapelUsuario } from "../../utils/autenticacao";
import * as AssinaturaController from "./assinatura.controller";

export const rotasAssinaturas = async (app: FastifyInstance) => {
    app.addHook("preHandler", exigirPapelUsuario(PapelUsuario.DONO));

    app.get("/assinatura", AssinaturaController.get);
    app.get("/assinatura/planos", AssinaturaController.listarPlanos);
    app.post("/assinatura/faturas/list", AssinaturaController.listarFaturas);
    app.post("/assinatura/simular-troca", { config: { leitura: true } }, AssinaturaController.simularTroca);
    app.post(
        "/assinatura/consultar-cupom",
        { config: { leitura: true }, preHandler: AssinaturaController.limitarConsultasCupom },
        AssinaturaController.consultarCupom,
    );

    const mudanca = { preHandler: AssinaturaController.limitarMudancas };

    const comCartao = { preHandler: AssinaturaController.limitarCartao };

    app.get("/assinatura/faturas/:fatura_id/pix", mudanca, AssinaturaController.buscarPix);
    app.post("/assinatura/faturas/:fatura_id/pagar-com-cartao", comCartao, AssinaturaController.pagarComCartao);
    app.post(
        "/assinatura/faturas/:fatura_id/pagar-com-cartao-salvo",
        comCartao,
        AssinaturaController.pagarComCartaoSalvo,
    );
    app.post("/assinatura/cartao", comCartao, AssinaturaController.salvarCartao);
    app.delete("/assinatura/cartao", mudanca, AssinaturaController.removerCartao);

    app.post("/assinatura/contratar", mudanca, AssinaturaController.contratar);
    app.post("/assinatura/trocar", mudanca, AssinaturaController.trocar);
    app.post("/assinatura/cancelar", mudanca, AssinaturaController.cancelar);
    app.post("/assinatura/reativar", mudanca, AssinaturaController.reativar);
    app.post("/assinatura/comprar-pacote", mudanca, AssinaturaController.comprarPacote);
};
