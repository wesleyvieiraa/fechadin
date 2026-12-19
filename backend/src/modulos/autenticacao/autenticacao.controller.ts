import {
    CanalCodigo,
    esquemaLogin,
    esquemaLoginWhatsapp,
    esquemaPedidoCodigo,
    esquemaPedidoCodigoSenha,
    esquemaRedefinirSenha,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { limitarTentativas, limparTentativas, obterIp } from "../../utils/requisicao";
import { gerarHashSha256 } from "../../utils/seguranca";
import { validarRequest } from "../../utils/validacao";
import * as CodigoVerificacaoUtil from "../codigo-verificacao/codigo-verificacao.util";
import * as AcessoCodigoUtil from "./acesso-codigo.util";
import * as SessaoUsuarioUtil from "./sessao-usuario.util";
import * as UsuarioUtil from "./usuario.util";

const JANELA_TENTATIVAS_SEGUNDOS = 15 * 60;
const MAXIMO_TENTATIVAS_IP = 30;
const MAXIMO_TENTATIVAS_EMAIL = 10;

const { LOGIN, REDEFINIR_SENHA } = CodigoVerificacaoUtil.FinalidadeCodigo;

export const login = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaLogin, request.body);
    const chaveEmail = `login:email:${gerarHashSha256(dados.email.toLowerCase())}`;

    await limitarTentativas(`login:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);
    await limitarTentativas(chaveEmail, MAXIMO_TENTATIVAS_EMAIL, JANELA_TENTATIVAS_SEGUNDOS);

    const usuario = await UsuarioUtil.autenticarPorSenha(dados);

    await limparTentativas(chaveEmail);
    await SessaoUsuarioUtil.abrir(reply, usuario.id);

    return reply.send(await UsuarioUtil.buscarLogado(usuario.id));
};

export const enviarCodigoLogin = async (request: FastifyRequest, reply: FastifyReply) => {
    const { whatsapp } = validarRequest(esquemaPedidoCodigo, request.body);

    const destino = AcessoCodigoUtil.montarDestino({ canal: CanalCodigo.WHATSAPP, whatsapp });

    await AcessoCodigoUtil.enviarCodigo(LOGIN, destino, obterIp(request));

    return reply.status(204).send();
};

export const loginWhatsapp = async (request: FastifyRequest, reply: FastifyReply) => {
    const { whatsapp, codigo } = validarRequest(esquemaLoginWhatsapp, request.body);
    const destino = AcessoCodigoUtil.montarDestino({ canal: CanalCodigo.WHATSAPP, whatsapp });

    await limitarTentativas(`login:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);

    const usuario = await AcessoCodigoUtil.autenticar(LOGIN, destino, codigo);

    await SessaoUsuarioUtil.abrir(reply, usuario.id);

    return reply.send(await UsuarioUtil.buscarLogado(usuario.id));
};

export const enviarCodigoSenha = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaPedidoCodigoSenha, request.body);

    await AcessoCodigoUtil.enviarCodigo(REDEFINIR_SENHA, AcessoCodigoUtil.montarDestino(dados), obterIp(request));

    return reply.status(204).send();
};

export const redefinirSenha = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaRedefinirSenha, request.body);
    const destino = AcessoCodigoUtil.montarDestino(dados);

    await limitarTentativas(`login:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);

    const usuario = await AcessoCodigoUtil.autenticar(REDEFINIR_SENHA, destino, dados.codigo);

    await UsuarioUtil.trocarSenha(usuario.id, dados.senha);

    if (destino.canal === CanalCodigo.EMAIL) {
        await UsuarioUtil.marcarEmailVerificado(usuario.id);
    }

    await SessaoUsuarioUtil.abrir(reply, usuario.id);

    return reply.send(await UsuarioUtil.buscarLogado(usuario.id));
};

export const logout = async (_request: FastifyRequest, reply: FastifyReply) => {
    await SessaoUsuarioUtil.fechar(reply);

    return reply.status(204).send();
};

export const getSessao = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(request.usuario);
};
