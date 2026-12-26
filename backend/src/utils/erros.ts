import type { ChaveFuncionalidade } from "@fechadin/shared";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";

import * as MonitoramentoUtil from "../integracoes/monitoramento/monitoramento.util";

/** Erro com status HTTP e mensagens para o envelope `{ errors: [...] }` devolvido ao front. */
export class ErroApi extends Error {
    readonly status: number;
    readonly mensagens: string[];
    /** Preenchida quando o bloqueio é do plano, para o front oferecer a mudança. */
    readonly funcionalidade?: ChaveFuncionalidade;
    /** Preenchida quando o bloqueio é por tempo, para o front mostrar a contagem. */
    readonly aguardarSegundos?: number;

    constructor(
        status: number,
        mensagens: string | string[],
        funcionalidade?: ChaveFuncionalidade,
        aguardarSegundos?: number,
    ) {
        const listaMensagens = Array.isArray(mensagens) ? mensagens : [mensagens];

        super(listaMensagens[0]);

        this.status = status;
        this.mensagens = listaMensagens;
        this.funcionalidade = funcionalidade;
        this.aguardarSegundos = aguardarSegundos;
    }
}

/** Mensagens próprias para os erros de envio de arquivo que o Fastify lança em inglês. */
const MENSAGENS_FASTIFY: Record<string, string> = {
    FST_ERR_CTP_BODY_TOO_LARGE: "Esse arquivo é grande demais.",
    FST_ERR_CTP_INVALID_MEDIA_TYPE: "Esse tipo de arquivo não é aceito.",
};

/** Converte qualquer erro lançado numa rota no envelope `{ errors: [...] }` com o status correto. */
export const tratarErro = (erro: FastifyError | ErroApi, request: FastifyRequest, reply: FastifyReply) => {
    if (erro instanceof ErroApi) {
        if (erro.status >= 500) {
            request.log.error({ motivo: erro.cause }, erro.message);
            MonitoramentoUtil.capturarErro(erro.cause ?? erro, { rota: request.routeOptions.url });
        }

        return reply.status(erro.status).send({
            errors: erro.mensagens,
            funcionalidade: erro.funcionalidade,
            aguardar_segundos: erro.aguardarSegundos,
        });
    }

    if (erro.statusCode && erro.statusCode < 500) {
        return reply.status(erro.statusCode).send({ errors: [MENSAGENS_FASTIFY[erro.code] ?? erro.message] });
    }

    request.log.error(erro);
    MonitoramentoUtil.capturarErro(erro, { rota: request.routeOptions.url });

    return reply.status(500).send({ errors: ["Ocorreu um erro inesperado. Tente novamente em alguns minutos."] });
};
