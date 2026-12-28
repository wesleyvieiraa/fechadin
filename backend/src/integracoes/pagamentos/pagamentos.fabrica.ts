import { env } from "../../config/env";
import { criarProvedorAsaas } from "./asaas.adapter";
import type { ProvedorPagamento } from "./pagamentos";
import { provedorPagamentoFalso } from "./pagamentos.falso";
import * as RegistroGatewayUtil from "./registro-gateway.util";

const PROVEDORES: Record<typeof env.PAGAMENTO_GATEWAY, () => ProvedorPagamento> = {
    simulado: () => provedorPagamentoFalso,
    asaas: () =>
        criarProvedorAsaas(
            {
                url: env.ASAAS_BASE_URL,
                chave: env.ASAAS_API_KEY,
                token_webhook: env.ASAAS_WEBHOOK_TOKEN,
            },
            RegistroGatewayUtil.registrar,
        ),
};

export const provedorPagamento = PROVEDORES[env.PAGAMENTO_GATEWAY]();
