import { logger } from "../config/logger";
import { redis } from "../config/redis";
import { registrarAgendados } from "../filas/agendados";
import { iniciarWorkers } from "../filas/workers";
import { smtpConfigurado } from "../integracoes/email/email.fabrica";
import * as MonitoramentoUtil from "../integracoes/monitoramento/monitoramento.util";
import * as RegistroGatewayUtil from "../integracoes/pagamentos/registro-gateway.util";
import { provedorPdf } from "../integracoes/pdf/pdf.fabrica";
import * as AlertaFilasUtil from "../modulos/sistema/alerta-filas.util";

const INTERVALO_VERIFICACAO_FILAS_MS = 60 * 1000;

MonitoramentoUtil.iniciar("worker");

// A fila importada pelos workers já abre esta conexão; o ping só espera ela ficar pronta.
await redis.ping();

const workers = iniciarWorkers();

await registrarAgendados();

for (const worker of workers) {
    worker.on("error", (erro) => {
        logger.error({ fila: worker.name, erro: erro.message }, "erro no worker");
        MonitoramentoUtil.capturarErro(erro, { fila: worker.name });
    });
    worker.on("failed", (job, erro) => {
        const esgotou = !job || erro.name === "UnrecoverableError" || job.attemptsMade >= (job.opts.attempts ?? 1);
        const dados = (job?.data ?? {}) as { empresa_id?: unknown };

        logger.error({ fila: worker.name, job: job?.name, job_id: job?.id, esgotou, erro: erro.message }, "job falhou");

        if (esgotou) {
            MonitoramentoUtil.capturarErro(erro, {
                fila: worker.name,
                job: job?.name,
                job_id: job?.id,
                empresa_id: typeof dados.empresa_id === "string" ? dados.empresa_id : undefined,
            });
        }
    });
}

// Fora das filas de propósito: com a fila `agendados` parada, o alerta precisa sair mesmo assim.
const verificarFilas = async () => {
    try {
        await AlertaFilasUtil.verificar();
    } catch (erro) {
        logger.warn({ erro: (erro as Error).message }, "verificação das filas falhou");
    }
};
const temporizadorFilas = setInterval(verificarFilas, INTERVALO_VERIFICACAO_FILAS_MS);

logger.info({ quantidade_workers: workers.length, smtp_configurado: smtpConfigurado }, "worker iniciado");

const encerrar = async () => {
    clearInterval(temporizadorFilas);
    await Promise.all(workers.map((worker) => worker.close()));
    await provedorPdf.encerrar();
    await RegistroGatewayUtil.aguardarPendentes();
    await MonitoramentoUtil.encerrar();
    await redis.quit();

    process.exit(0);
};

process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);
