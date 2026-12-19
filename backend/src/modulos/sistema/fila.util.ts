import {
    FILTROS_FILA_FALHAS,
    type FiltroFilaFalhas,
    type FiltrosFalhas,
    type JobFalho,
    type ListaFalhas,
    NOMES_FILA,
    type NomeFila,
    type ResumoFila,
} from "@fechadin/shared";
import type { Job } from "bullmq";

import { FILAS } from "../../filas/filas";
import { ErroApi } from "../../utils/erros";

/** Texto em minúsculas e sem acentos, para a busca não diferenciar os dois. */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const converter = (fila: NomeFila, job: Job): JobFalho => {
    const dados = (job.data ?? {}) as Record<string, unknown>;

    return {
        fila,
        id: job.id ?? "",
        nome: job.name,
        empresa_id: typeof dados.empresa_id === "string" ? dados.empresa_id : null,
        motivo: job.failedReason ?? "",
        tentativas: job.attemptsMade,
        criado_em: new Date(job.timestamp).toISOString(),
        falhou_em: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
        dados,
    };
};

/** Quantos jobs cada fila tem aguardando, rodando, agendados e com falha. */
export const resumir = async (): Promise<ResumoFila[]> => {
    return Promise.all(
        NOMES_FILA.map(async (fila) => {
            const [contagens, pausada] = await Promise.all([
                FILAS[fila].getJobCounts("waiting", "prioritized", "active", "delayed", "failed"),
                FILAS[fila].isPaused(),
            ]);

            return {
                fila,
                aguardando: (contagens.waiting ?? 0) + (contagens.prioritized ?? 0),
                ativos: contagens.active ?? 0,
                agendados: contagens.delayed ?? 0,
                falhas: contagens.failed ?? 0,
                pausada,
            };
        }),
    );
};

const buscarTodasFalhas = async (): Promise<JobFalho[]> => {
    const porFila = await Promise.all(
        NOMES_FILA.map(async (fila) => {
            const jobs = await FILAS[fila].getFailed();

            return jobs.filter(Boolean).map((job) => converter(fila, job));
        }),
    );

    return porFila.flat();
};

/** Ordena pela data da falha; sem ela, pela criação. */
const compararFalhas = (direcao: FiltrosFalhas["direcao"]) => (primeiro: JobFalho, segundo: JobFalho) => {
    const diferenca = (primeiro.falhou_em ?? primeiro.criado_em).localeCompare(segundo.falhou_em ?? segundo.criado_em);

    return direcao === "asc" ? diferenca : -diferenca;
};

/** Jobs que esgotaram as tentativas, de todas as filas; a lista vem do Redis e é filtrada e paginada aqui. */
export const listarFalhas = async (filtros: FiltrosFalhas): Promise<ListaFalhas> => {
    const todas = await buscarTodasFalhas();
    const busca = normalizar(filtros.busca);

    const contagens = Object.fromEntries(
        FILTROS_FILA_FALHAS.map((fila) => [
            fila,
            fila === "todas" ? todas.length : todas.filter((job) => job.fila === fila).length,
        ]),
    ) as Record<FiltroFilaFalhas, number>;

    const filtradas = todas
        .filter((job) => filtros.fila === "todas" || job.fila === filtros.fila)
        .filter((job) => !busca || normalizar(`${job.nome} ${job.motivo} ${job.empresa_id ?? ""}`).includes(busca))
        .sort(compararFalhas(filtros.direcao));

    const inicio = (filtros.page - 1) * filtros.rows;

    return {
        data: filtradas.slice(inicio, inicio + filtros.rows),
        total: filtradas.length,
        page: filtros.page,
        rows: filtros.rows,
        contagens,
    };
};

/** Põe o job com falha de volta na fila; lança 404 quando ele não está mais entre as falhas. */
export const reprocessar = async (fila: NomeFila, jobId: string): Promise<JobFalho> => {
    const job = await FILAS[fila].getJob(jobId);

    if (!job || !(await job.isFailed())) {
        throw new ErroApi(404, "Este job não está mais entre as falhas.");
    }

    await job.retry("failed");

    return converter(fila, job);
};

/** Total de jobs na lista de falhas, somando todas as filas. */
export const contarFalhas = async (): Promise<number> => {
    const contagens = await Promise.all(NOMES_FILA.map((fila) => FILAS[fila].getFailedCount()));

    return contagens.reduce((total, quantidade) => total + quantidade, 0);
};

/** Quantos jobs aguardando são lidos por fila para achar o que espera há mais tempo. */
const AMOSTRA_ESPERA = 50;

/**
 * Milissegundos que o job está pronto para rodar sem ter começado: conta a partir do fim do `delay` ou, numa nova
 * tentativa, do início da tentativa anterior (o BullMQ não grava quando o job voltou a aguardar).
 */
export const calcularEspera = (job: Pick<Job, "timestamp" | "delay" | "processedOn">, agora: number): number => {
    const prontoDesde = Math.max(job.timestamp + (job.delay ?? 0), job.processedOn ?? 0);

    return Math.max(0, agora - prontoDesde);
};

/** Maior espera (em ms) entre os jobs aguardando de cada fila; 0 na fila vazia. */
export const medirEsperas = async (agora = Date.now()): Promise<Record<NomeFila, number>> => {
    const esperas = await Promise.all(
        NOMES_FILA.map(async (fila) => {
            const jobs = await FILAS[fila].getJobs(["waiting", "prioritized"], 0, AMOSTRA_ESPERA - 1, true);
            const maior = Math.max(0, ...jobs.filter(Boolean).map((job) => calcularEspera(job, agora)));

            return [fila, maior] as const;
        }),
    );

    return Object.fromEntries(esperas) as Record<NomeFila, number>;
};
