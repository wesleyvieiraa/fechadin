import { esquemaAprovacaoOrcamento, esquemaPagarEtapa, esquemaPedidoAlteracao } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as CatalogoJobs from "../catalogo/catalogo.jobs";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { obterVisitante } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as CobrancaUtil from "../recebimentos/cobranca.util";
import { avisarPagamento } from "../recebimentos/recebimentos.jobs";
import * as OrcamentoPublicoUtil from "./orcamento-publico.util";
import * as OrcamentosJobs from "./orcamentos.jobs";
import { esquemaParametrosPublicos } from "./orcamentos.schemas";

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);
    const orcamento = await OrcamentoPublicoUtil.buscar(token);

    void CobrancaUtil.adiantarTarifas({ token });

    return reply.send(orcamento);
};

export const visualizar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);

    const evento = await db.transaction((transacao) =>
        OrcamentoPublicoUtil.visualizar(transacao, token, obterVisitante(request)),
    );

    if (evento) {
        await OrcamentosJobs.enfileirarAviso(evento);
        await CatalogoJobs.enfileirarIndexacao(evento.empresa_id);
        TempoRealUtil.emitirParaEmpresa(evento.empresa_id, "orcamento.visualizado", {
            orcamento_id: evento.orcamento_id,
        });
    }

    return reply.status(204).send();
};

export const aprovar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);
    const dados = validarRequest(esquemaAprovacaoOrcamento, request.body);

    const evento = await db.transaction((transacao) =>
        OrcamentoPublicoUtil.aprovar(transacao, token, dados, obterVisitante(request)),
    );

    await OrcamentosJobs.enfileirarAviso(evento);
    await CatalogoJobs.enfileirarIndexacao(evento.empresa_id);
    TempoRealUtil.emitirParaEmpresa(evento.empresa_id, "orcamento.aprovado", { orcamento_id: evento.orcamento_id });

    return reply.send(await OrcamentoPublicoUtil.buscar(token));
};

export const listarOpcoesPagamento = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);

    return reply.send(await CobrancaUtil.listarOpcoes(token));
};

export const pagar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);
    const dados = validarRequest(esquemaPagarEtapa, request.body);

    const { empresa_id, orcamento_id, pagamento } = await db.transaction((transacao) =>
        CobrancaUtil.iniciar(transacao, token, dados),
    );

    TempoRealUtil.emitirParaEmpresa(empresa_id, "pagamento.recebido", { orcamento_id });

    return reply.send(pagamento);
};

/** Consulta o provedor na hora, para quem pagou e o aviso ainda não chegou. */
export const conferirPagamento = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);

    await avisarPagamento(await CobrancaUtil.conferirPeloLink(token));

    return reply.send(await OrcamentoPublicoUtil.buscar(token));
};

export const pedirAlteracao = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaParametrosPublicos, request.params);
    const dados = validarRequest(esquemaPedidoAlteracao, request.body);

    const evento = await db.transaction((transacao) =>
        OrcamentoPublicoUtil.pedirAlteracao(transacao, token, dados, obterVisitante(request)),
    );

    await OrcamentosJobs.enfileirarAviso(evento);
    TempoRealUtil.emitirParaEmpresa(evento.empresa_id, "orcamento.alteracao_solicitada", {
        orcamento_id: evento.orcamento_id,
    });

    return reply.send(await OrcamentoPublicoUtil.buscar(token));
};
