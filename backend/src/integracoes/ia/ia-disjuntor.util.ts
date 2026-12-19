import type { NomeProvedorIa } from "@fechadin/shared";

import { redis } from "../../config/redis";

const MAXIMO_FALHAS = 5;
const JANELA_FALHAS_SEGUNDOS = 2 * 60;
const PAUSA_SEGUNDOS = 5 * 60;

const montarChaves = (provedor: NomeProvedorIa) => ({
    falhas: `ia:falhas:${provedor}`,
    pausa: `ia:pausa:${provedor}`,
});

/** Diz se o provedor está sendo pulado por falhar demais; vale para todos os processos. */
export const estaPausado = async (provedor: NomeProvedorIa): Promise<boolean> => {
    return (await redis.exists(montarChaves(provedor).pausa)) === 1;
};

/** Conta a falha e pausa o provedor por 5 min quando chega a 5 em 2 min. */
export const registrarFalha = async (provedor: NomeProvedorIa) => {
    const { falhas, pausa } = montarChaves(provedor);
    const respostas = await redis.multi().incr(falhas).expire(falhas, JANELA_FALHAS_SEGUNDOS, "NX").exec();

    if (Number(respostas?.[0]?.[1]) >= MAXIMO_FALHAS) {
        await redis.multi().set(pausa, "1", "EX", PAUSA_SEGUNDOS).del(falhas).exec();
    }
};
