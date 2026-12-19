import { env } from "../../config/env";
import { criarProvedorAsaas } from "./asaas.adapter";
import type { ProvedorPagamento } from "./pagamentos";
import { provedorPagamentoFalso } from "./pagamentos.falso";

const PROVEDORES: Record<typeof env.PAGAMENTO_GATEWAY, () => ProvedorPagamento> = {
    simulado: () => provedorPagamentoFalso,
    asaas: () =>
        criarProvedorAsaas({
            url: env.ASAAS_BASE_URL,
            chave: env.ASAAS_API_KEY,
            token_webhook: env.ASAAS_WEBHOOK_TOKEN,
        }),
};

export const provedorPagamento = PROVEDORES[env.PAGAMENTO_GATEWAY]();
