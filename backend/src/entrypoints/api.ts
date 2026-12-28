import { criarApp } from "../app";
import { env } from "../config/env";
import * as MonitoramentoUtil from "../integracoes/monitoramento/monitoramento.util";
import * as RegistroGatewayUtil from "../integracoes/pagamentos/registro-gateway.util";
import { iniciarTempoReal } from "../tempo-real/servidor";
import { iniciarTempoRealAdmin } from "../tempo-real/servidor-admin";

MonitoramentoUtil.iniciar("api");

const app = await criarApp();

iniciarTempoReal(app);
iniciarTempoRealAdmin(app);

const encerrar = async () => {
    await app.close();
    await RegistroGatewayUtil.aguardarPendentes();
    await MonitoramentoUtil.encerrar();

    process.exit(0);
};

process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);

await app.listen({ host: env.API_HOST, port: env.API_PORT });
