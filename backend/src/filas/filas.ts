import { NomeFila } from "@fechadin/shared";
import { Queue } from "bullmq";

import { redis } from "../config/redis";

/** Espera de 2 s, 8 s, 32 s... entre tentativas; usada pelos workers com `backoff: { type: "custom" }`. */
export const calcularEspera = (tentativasFeitas: number): number => 2000 * 4 ** (tentativasFeitas - 1);

const criarFila = (nome: NomeFila, tentativas: number) => {
    return new Queue(nome, {
        connection: redis,
        defaultJobOptions: {
            attempts: tentativas,
            backoff: { type: "custom" },
            removeOnComplete: true,
            removeOnFail: { age: 7 * 24 * 60 * 60 },
        },
    });
};

export const filaEntrada = criarFila(NomeFila.ENTRADA, 3);

export const filaMidia = criarFila(NomeFila.MIDIA, 3);

export const filaIa = criarFila(NomeFila.IA, 1);

export const filaSaida = criarFila(NomeFila.SAIDA, 5);

export const filaPagamentos = criarFila(NomeFila.PAGAMENTOS, 5);

export const filaPdf = criarFila(NomeFila.PDF, 3);

export const filaAgendados = criarFila(NomeFila.AGENDADOS, 3);

/** Todas as filas pelo nome, para o admin listar e reprocessar. */
export const FILAS: Record<NomeFila, Queue> = {
    entrada: filaEntrada,
    midia: filaMidia,
    ia: filaIa,
    pdf: filaPdf,
    saida: filaSaida,
    pagamentos: filaPagamentos,
    agendados: filaAgendados,
};
