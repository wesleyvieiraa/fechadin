import { esquemaFiltrosOrcamentos, esquemaOrcamento } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { validarRequest } from "../../utils/validacao";
import * as CatalogoJobs from "../catalogo/catalogo.jobs";
import * as CobrancaUtil from "../recebimentos/cobranca.util";
import { avisarPagamento } from "../recebimentos/recebimentos.jobs";
import * as OrcamentoUtil from "./orcamento.util";
import * as OrcamentosJobs from "./orcamentos.jobs";
import { esquemaParametrosOrcamento } from "./orcamentos.schemas";

export const list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosOrcamentos, request.body);

    return reply.send(await OrcamentoUtil.listar(request.usuario.empresa_id, filtros));
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaOrcamento, request.body);
    const { empresa_id } = request.usuario;

    const { orcamento_id, orcamento_versao_id } = await db.transaction((transacao) =>
        OrcamentoUtil.criar(transacao, empresa_id, dados),
    );

    await OrcamentosJobs.enfileirarRenderizacao({ empresa_id, orcamento_versao_id });

    return reply.send(await OrcamentoUtil.buscar(empresa_id, orcamento_id));
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);

    return reply.send(await OrcamentoUtil.buscar(request.usuario.empresa_id, orcamento_id));
};

export const update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const dados = validarRequest(esquemaOrcamento, request.body);
    const { empresa_id } = request.usuario;

    const orcamentoVersaoId = await db.transaction((transacao) =>
        OrcamentoUtil.editar(transacao, empresa_id, orcamento_id, dados),
    );

    await OrcamentosJobs.enfileirarRenderizacao({ empresa_id, orcamento_versao_id: orcamentoVersaoId });

    return reply.send(await OrcamentoUtil.buscar(empresa_id, orcamento_id));
};

/** Pede de novo o PDF da versão atual que não ficou pronto. */
export const gerarPdf = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const { empresa_id } = request.usuario;
    const orcamento = await OrcamentoUtil.buscar(empresa_id, orcamento_id);

    if (!orcamento.pdf_url) {
        const orcamentoVersaoId = await OrcamentoUtil.buscarVersaoAtualId(empresa_id, orcamento_id);

        await OrcamentosJobs.enfileirarRenderizacao({ empresa_id, orcamento_versao_id: orcamentoVersaoId });
    }

    return reply.send(orcamento);
};

/** Libera a próxima etapa do pagamento no link que o cliente já tem. */
export const cobrarEtapa = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => CobrancaUtil.cobrarProxima(transacao, empresa_id, orcamento_id));

    void CobrancaUtil.adiantarTarifas({ orcamento_id });

    return reply.send(await OrcamentoUtil.buscar(empresa_id, orcamento_id));
};

/** Consulta o provedor na hora, sem esperar o aviso. */
export const conferirPagamento = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const { empresa_id } = request.usuario;

    await avisarPagamento(await CobrancaUtil.conferir(empresa_id, orcamento_id));

    return reply.send(await OrcamentoUtil.buscar(empresa_id, orcamento_id));
};

/** Marca como enviado o orçamento que a empresa acabou de compartilhar; repetir não muda nada. */
export const enviar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { orcamento_id } = validarRequest(esquemaParametrosOrcamento, request.params);
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => OrcamentoUtil.enviar(transacao, empresa_id, orcamento_id));
    await CatalogoJobs.enfileirarIndexacao(empresa_id);

    return reply.send(await OrcamentoUtil.buscar(empresa_id, orcamento_id));
};
