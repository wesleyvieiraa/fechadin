import {
    CanalCodigo,
    type CodigoSenhaConferido,
    esquemaConferirCodigo,
    esquemaLogin,
    esquemaLoginWhatsapp,
    esquemaPedidoCodigo,
    esquemaPedidoCodigoSenha,
    esquemaRedefinirSenha,
    esquemaTrocarSenhaProvisoria,
} from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { ErroApi } from "../../utils/erros";
import { limitarTentativas, limparTentativas, obterIp } from "../../utils/requisicao";
import { gerarHashSha256 } from "../../utils/seguranca";
import { validarRequest } from "../../utils/validacao";
import * as CodigoVerificacaoUtil from "../codigo-verificacao/codigo-verificacao.util";
import * as AcessoCodigoUtil from "./acesso-codigo.util";
import * as RedefinicaoSenhaUtil from "./redefinicao-senha.util";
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

    return reply.send(await AcessoCodigoUtil.enviarCodigo(LOGIN, destino, obterIp(request)));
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

    const destino = AcessoCodigoUtil.montarDestino(dados);

    return reply.send(await AcessoCodigoUtil.enviarCodigo(REDEFINIR_SENHA, destino, obterIp(request)));
};

/** Consome o código e devolve o token que autoriza a troca da senha. */
export const conferirCodigoSenha = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaConferirCodigo, request.body);
    const destino = AcessoCodigoUtil.montarDestino(dados);

    await limitarTentativas(`login:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);

    const usuario = await AcessoCodigoUtil.autenticar(REDEFINIR_SENHA, destino, dados.codigo);
    const token = await RedefinicaoSenhaUtil.criarToken({ usuario_id: usuario.id, canal: destino.canal });
    const resposta: CodigoSenhaConferido = { token };

    return reply.send(resposta);
};

export const redefinirSenha = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token, senha } = validarRequest(esquemaRedefinirSenha, request.body);

    await limitarTentativas(`login:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);

    const { usuario_id, canal } = await RedefinicaoSenhaUtil.consumirToken(token);

    await UsuarioUtil.trocarSenha(usuario_id, senha);

    if (canal === CanalCodigo.EMAIL) {
        await UsuarioUtil.marcarEmailVerificado(usuario_id);
    }

    await SessaoUsuarioUtil.abrir(reply, usuario_id);

    return reply.send(await UsuarioUtil.buscarLogado(usuario_id));
};

export const logout = async (_request: FastifyRequest, reply: FastifyReply) => {
    await SessaoUsuarioUtil.fechar(reply);

    return reply.status(204).send();
};

/** Troca a senha provisória e reabre a sessão, que a troca encerraria; lança 422 quando a senha já é da pessoa. */
export const trocarSenhaProvisoria = async (request: FastifyRequest, reply: FastifyReply) => {
    const { senha } = validarRequest(esquemaTrocarSenhaProvisoria, request.body);
    const { id, senha_provisoria, suporte } = request.usuario;

    if (suporte) {
        throw new ErroApi(403, "Só o dono da conta pode criar a senha.");
    }

    if (!senha_provisoria) {
        throw new ErroApi(422, 'Sua senha já foi criada. Para trocar, use "Esqueci a senha".');
    }

    await UsuarioUtil.exigirSenhaDiferente(id, senha);
    await UsuarioUtil.trocarSenha(id, senha);
    await SessaoUsuarioUtil.abrir(reply, id);

    return reply.send(await UsuarioUtil.buscarLogado(id));
};

export const getSessao = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(request.usuario);
};
