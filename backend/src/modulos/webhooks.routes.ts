import type { FastifyInstance } from "fastify";

import { provedorPagamento } from "../integracoes/pagamentos/pagamentos.fabrica";
import { canalMensagem } from "../integracoes/whatsapp/whatsapp.fabrica";
import * as WebhookPagamentoController from "./assinaturas/webhook-pagamento.controller";
import * as WebhookWhatsappController from "./conversas/webhook-whatsapp.controller";
import * as WebhookSubcontaController from "./recebimentos/webhook-subconta.controller";

/** Superfície `/webhooks`: sem sessão; cada provedor é conferido pelo próprio aviso, lido sem conversão. */
export const rotasWebhooks = async (app: FastifyInstance) => {
    app.removeAllContentTypeParsers();
    app.addContentTypeParser("application/json", { parseAs: "buffer" }, (_request, corpo, concluir) => {
        concluir(null, corpo);
    });

    app.get("/whatsapp", WebhookWhatsappController.confirmar);
    app.post("/whatsapp", { bodyLimit: canalMensagem.webhook.limite_corpo_bytes }, WebhookWhatsappController.receber);
    app.post(`/pagamentos/${provedorPagamento.nome}`, WebhookPagamentoController.receber);
    app.post("/pagamentos/subcontas/:conta_id", WebhookSubcontaController.receber);
};
