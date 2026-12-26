import { esquemaCadastro, esquemaDadosCadastro, EventoConversao, montarWaId } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { limitarTentativas, obterIp, obterVisitante } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as SessaoUsuarioUtil from "../autenticacao/sessao-usuario.util";
import { enfileirarCodigoWhatsapp } from "../codigo-verificacao/codigo-verificacao.jobs";
import * as CodigoVerificacaoUtil from "../codigo-verificacao/codigo-verificacao.util";
import { enfileirarConversao } from "../conversoes/conversoes.jobs";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as EmpresaUtil from "../empresas/empresa.util";
import * as PlanoUtil from "../planos/plano.util";

const JANELA_TENTATIVAS_SEGUNDOS = 15 * 60;
const MAXIMO_TENTATIVAS_IP = 30;

const { CADASTRO } = CodigoVerificacaoUtil.FinalidadeCodigo;

export const getOpcoes = async (_request: FastifyRequest, reply: FastifyReply) => {
    const planos = await PlanoUtil.listarPublicos();
    const { dias_teste } = await ConfiguracaoUtil.buscar(db);

    return reply.send({ planos, dias_teste });
};

export const enviarCodigo = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaDadosCadastro, request.body);
    const waId = montarWaId(dados.whatsapp);

    await CodigoVerificacaoUtil.limitarPedidosIp(obterIp(request));
    await EmpresaUtil.garantirDisponivel(dados);

    const espera = await CodigoVerificacaoUtil.reservarEnvio(CADASTRO, waId);

    await enfileirarCodigoWhatsapp(waId, await CodigoVerificacaoUtil.emitir(CADASTRO, waId));

    return reply.send(espera);
};

export const store = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaCadastro, request.body);
    const visitante = obterVisitante(request);
    const { ip } = visitante;

    await limitarTentativas(`cadastro:ip:${ip}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);
    await EmpresaUtil.garantirDisponivel(dados);
    await CodigoVerificacaoUtil.consumir(CADASTRO, montarWaId(dados.whatsapp), dados.codigo);

    const { usuario_id, empresa_id } = await db.transaction((transacao) =>
        EmpresaUtil.cadastrar(transacao, dados, visitante),
    );

    TempoRealUtil.emitirParaAdmin("painel.atualizado");
    await enfileirarConversao(empresa_id, EventoConversao.CADASTRO);
    await SessaoUsuarioUtil.abrir(reply, usuario_id);

    return reply.status(204).send();
};
