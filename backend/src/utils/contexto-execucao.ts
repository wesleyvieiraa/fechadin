import { AsyncLocalStorage } from "node:async_hooks";

/** Identificadores da requisição ou do job em execução, anexados a todo log e a todo erro enviado ao Sentry. */
export type ContextoExecucao = {
    request_id?: string;
    job_id?: string;
    fila?: string;
    job?: string;
    empresa_id?: string;
};

const armazenamento = new AsyncLocalStorage<ContextoExecucao>();

/** Roda `funcao` com o contexto informado; o que ela chamar, inclusive de forma assíncrona, enxerga o mesmo contexto. */
export const executarComContexto = <Retorno>(contexto: ContextoExecucao, funcao: () => Retorno): Retorno => {
    return armazenamento.run(contexto, funcao);
};

/** Contexto atual; `undefined` fora de requisição e de job. */
export const buscarContexto = (): ContextoExecucao | undefined => armazenamento.getStore();

/** Acrescenta campos ao contexto atual (ex.: `empresa_id` depois da autenticação); fora de contexto, não faz nada. */
export const complementarContexto = (campos: Partial<ContextoExecucao>) => {
    const contexto = armazenamento.getStore();

    if (contexto) {
        Object.assign(contexto, campos);
    }
};
