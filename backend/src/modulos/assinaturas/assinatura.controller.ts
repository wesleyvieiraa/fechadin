import {
    esquemaCartao,
    esquemaConsultaCupom,
    esquemaContratacao,
    esquemaEscolhaPlano,
    esquemaFiltrosFaturas,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as PlanoUtil from "../planos/plano.util";
import { esquemaParametrosFatura } from "./assinaturas.schemas";
import * as PagamentoFaturaUtil from "./pagamento-fatura.util";
import * as ConsultaAssinaturaUtil from "./consulta-assinatura.util";
import * as ContratacaoUtil from "./contratacao.util";
import * as CupomAssinaturaUtil from "./cupom-assinatura.util";
import * as FaturaUtil from "./fatura.util";
import * as TrocaPlanoUtil from "./troca-plano.util";

const JANELA_SEGUNDOS = 15 * 60;
const MAXIMO_MUDANCAS = 20;
const MAXIMO_CONSULTAS_CUPOM = 30;
const MAXIMO_TENTATIVAS_CARTAO = 8;

/** Cada mudança chama o provedor: limita por empresa. */
export const limitarMudancas = async (request: FastifyRequest) => {
    await limitarTentativas(`assinatura:${request.usuario.empresa_id}`, MAXIMO_MUDANCAS, JANELA_SEGUNDOS);
};

/** Cada código errado é uma tentativa: limita por empresa para ninguém adivinhar cupons. */
export const limitarConsultasCupom = async (request: FastifyRequest) => {
    await limitarTentativas(`cupom:${request.usuario.empresa_id}`, MAXIMO_CONSULTAS_CUPOM, JANELA_SEGUNDOS);
};

/** Limite curto por empresa, para a tela não servir de teste de cartões roubados. */
export const limitarCartao = async (request: FastifyRequest) => {
    await limitarTentativas(`cartao:${request.usuario.empresa_id}`, MAXIMO_TENTATIVAS_CARTAO, JANELA_SEGUNDOS);
};

const avisar = (empresaId: string) => {
    TempoRealUtil.emitirParaEmpresa(empresaId, "assinatura.atualizada", { empresa_id: empresaId });
    TempoRealUtil.emitirParaAdmin("painel.atualizado");
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await ConsultaAssinaturaUtil.buscar(request.usuario.empresa_id));
};

export const listarPlanos = async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await PlanoUtil.listarPublicos());
};

export const listarFaturas = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosFaturas, request.body);

    return reply.send(await FaturaUtil.listar(request.usuario.empresa_id, filtros));
};

export const buscarPix = async (request: FastifyRequest, reply: FastifyReply) => {
    const { fatura_id } = validarRequest(esquemaParametrosFatura, request.params);

    return reply.send(await PagamentoFaturaUtil.buscarPix(request.usuario.empresa_id, fatura_id));
};

export const pagarComCartao = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id, email } = request.usuario;
    const { fatura_id } = validarRequest(esquemaParametrosFatura, request.params);
    const cartao = validarRequest(esquemaCartao, request.body);
    const pagamento = await PagamentoFaturaUtil.pagar(empresa_id, fatura_id, { cartao, email, ip: obterIp(request) });

    avisar(empresa_id);

    return reply.send(pagamento);
};

export const pagarComCartaoSalvo = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;
    const { fatura_id } = validarRequest(esquemaParametrosFatura, request.params);
    const pagamento = await PagamentoFaturaUtil.pagar(empresa_id, fatura_id, null);

    avisar(empresa_id);

    return reply.send(pagamento);
};

export const salvarCartao = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id, email } = request.usuario;
    const cartao = validarRequest(esquemaCartao, request.body);

    await db.transaction((transacao) =>
        PagamentoFaturaUtil.salvar(transacao, empresa_id, { cartao, email, ip: obterIp(request) }),
    );
    avisar(empresa_id);

    return reply.send(await ConsultaAssinaturaUtil.buscar(empresa_id));
};

export const removerCartao = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => PagamentoFaturaUtil.remover(transacao, empresa_id));
    avisar(empresa_id);

    return reply.send(await ConsultaAssinaturaUtil.buscar(empresa_id));
};

export const contratar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;
    const dados = validarRequest(esquemaContratacao, request.body);

    await db.transaction((transacao) => ContratacaoUtil.contratar(transacao, empresa_id, dados));
    avisar(empresa_id);

    return reply.send(await ConsultaAssinaturaUtil.buscar(empresa_id));
};

export const consultarCupom = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaConsultaCupom, request.body);

    return reply.send(await CupomAssinaturaUtil.consultar(request.usuario.empresa_id, dados));
};

export const simularTroca = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaEscolhaPlano, request.body);

    return reply.send(await TrocaPlanoUtil.simular(request.usuario.empresa_id, dados));
};

export const trocar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;
    const dados = validarRequest(esquemaEscolhaPlano, request.body);
    const urlPagamento = await db.transaction((transacao) => TrocaPlanoUtil.trocar(transacao, empresa_id, dados));

    avisar(empresa_id);

    return reply.send({ url_pagamento: urlPagamento });
};

export const cancelar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => ContratacaoUtil.cancelar(transacao, empresa_id));
    avisar(empresa_id);

    return reply.send(await ConsultaAssinaturaUtil.buscar(empresa_id));
};

export const reativar = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;

    await db.transaction((transacao) => ContratacaoUtil.reativar(transacao, empresa_id));
    avisar(empresa_id);

    return reply.send(await ConsultaAssinaturaUtil.buscar(empresa_id));
};

export const comprarPacote = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;
    const urlPagamento = await db.transaction((transacao) => ContratacaoUtil.comprarPacote(transacao, empresa_id));

    avisar(empresa_id);

    return reply.send({ url_pagamento: urlPagamento });
};
