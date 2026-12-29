import { env } from "../../config/env";
import { criarProvedorSubcontasAsaas } from "./asaas-subcontas.adapter";
import * as RegistroGatewayUtil from "./registro-gateway.util";
import type { ProvedorSubconta } from "./subcontas";
import { provedorSubcontasFalso } from "./subcontas.falso";

const PROVEDORES: Record<typeof env.PAGAMENTO_GATEWAY, () => ProvedorSubconta> = {
    simulado: () => provedorSubcontasFalso,
    asaas: () =>
        criarProvedorSubcontasAsaas(
            { url: env.ASAAS_BASE_URL, chave: env.ASAAS_API_KEY },
            RegistroGatewayUtil.registrar,
        ),
};

export const provedorSubcontas = PROVEDORES[env.PAGAMENTO_GATEWAY]();

/** Com o ambiente de testes do provedor em produção, ninguém receberia de verdade. */
export const RECEBIMENTO_DISPONIVEL = env.NODE_ENV !== "production" || !env.ASAAS_BASE_URL.includes("sandbox");
