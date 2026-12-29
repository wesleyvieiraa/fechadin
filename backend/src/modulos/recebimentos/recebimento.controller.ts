import { esquemaAtivarRecebimento, esquemaFiltrosTransferencias, esquemaTransferencia } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { ErroApi } from "../../utils/erros";
import { limitarTentativas } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as UsuarioUtil from "../autenticacao/usuario.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";
import * as CostumePagamentoUtil from "./costume-pagamento.util";
import * as TransferenciaUtil from "./transferencia.util";

const JANELA_SEGUNDOS = 15 * 60;
const MAXIMO_ATIVACOES = 5;
const MAXIMO_TRANSFERENCIAS = 5;

/** O acesso de suporte vê, mas não abre conta nem move dinheiro da empresa. */
const recusarSuporte = ({ usuario }: FastifyRequest) => {
    if (usuario.suporte) {
        throw new ErroApi(403, "Só o próprio usuário pode fazer isso.");
    }
};

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await ContaPagamentoUtil.montarResumo(request.usuario.empresa_id));
};

/** Condição de pagamento de costume e se dá para cobrar pelo link, para preencher um orçamento novo. */
export const buscarCostume = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = request.usuario;
    const podeCobrar = await ContaPagamentoUtil.podeCobrar(db, empresa_id);

    const costume = await CostumePagamentoUtil.buscar(empresa_id, podeCobrar);

    return reply.send({ costume, pode_cobrar: podeCobrar });
};

export const ativar = async (request: FastifyRequest, reply: FastifyReply) => {
    recusarSuporte(request);

    const dados = validarRequest(esquemaAtivarRecebimento, request.body);
    const { empresa_id } = request.usuario;

    await limitarTentativas(`ativar_recebimento:${empresa_id}`, MAXIMO_ATIVACOES, JANELA_SEGUNDOS);
    await ContaPagamentoUtil.ativar(empresa_id, dados);

    return reply.send(await ContaPagamentoUtil.montarResumo(empresa_id));
};

export const listarTransferencias = async (request: FastifyRequest, reply: FastifyReply) => {
    const filtros = validarRequest(esquemaFiltrosTransferencias, request.body);
    const { empresa_id } = request.usuario;
    const conta = await ContaPagamentoUtil.buscar(db, empresa_id);

    if (conta && filtros.page === 1) {
        await TransferenciaUtil.sincronizarPendentes(conta).catch(() => undefined);
    }

    return reply.send(await TransferenciaUtil.listar(empresa_id, filtros));
};

export const transferir = async (request: FastifyRequest, reply: FastifyReply) => {
    recusarSuporte(request);

    const { senha, ...dados } = validarRequest(esquemaTransferencia, request.body);
    const { id, empresa_id } = request.usuario;

    await limitarTentativas(`transferir:${id}`, MAXIMO_TRANSFERENCIAS, JANELA_SEGUNDOS);
    await UsuarioUtil.exigirSenha(id, senha);
    await TransferenciaUtil.solicitar(empresa_id, dados);

    return reply.send(await ContaPagamentoUtil.montarResumo(empresa_id));
};
