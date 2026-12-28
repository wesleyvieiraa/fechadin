import * as GatewayLogUtil from "./gateway-log.util";

export const JOB_LIMPAR_GATEWAY_LOGS = "gateway_logs.limpar";

export const processarLimparGatewayLogs = async () => {
    await GatewayLogUtil.limpar();
};
