import { esquemaCodigoAdmin, esquemaLoginAdmin } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { db } from "../../db/conexao";
import { limitarTentativas, limparTentativas, obterIp } from "../../utils/requisicao";
import { gerarHashSha256 } from "../../utils/seguranca";
import { validarRequest } from "../../utils/validacao";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as AdministradorUtil from "./administrador.util";
import * as LoginPendenteUtil from "./login-pendente.util";
import * as SessaoAdminUtil from "./sessao-admin.util";

const JANELA_TENTATIVAS_SEGUNDOS = 15 * 60;
const MAXIMO_TENTATIVAS_IP = 30;
const MAXIMO_TENTATIVAS_EMAIL = 10;
const MAXIMO_TENTATIVAS_CODIGO = 10;

/** Primeira etapa: confere e-mail e senha e libera a conferência do código, sem abrir a sessão. */
export const login = async (request: FastifyRequest, reply: FastifyReply) => {
    const dados = validarRequest(esquemaLoginAdmin, request.body);
    const ip = obterIp(request);
    const chaveEmail = `login_admin:email:${gerarHashSha256(AdministradorUtil.normalizarEmail(dados.email))}`;

    await limitarTentativas(`login_admin:ip:${ip}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);
    await limitarTentativas(chaveEmail, MAXIMO_TENTATIVAS_EMAIL, JANELA_TENTATIVAS_SEGUNDOS);

    const administradorId = await AdministradorUtil.conferirCredenciais(dados);
    const token = await LoginPendenteUtil.criar(administradorId);

    await limparTentativas(chaveEmail);

    return reply
        .setCookie(LoginPendenteUtil.COOKIE_LOGIN_PENDENTE, token, LoginPendenteUtil.OPCOES_COOKIE)
        .status(204)
        .send();
};

/** Segunda etapa: confere o código de quem já passou pela senha e abre a sessão. */
export const confirmarCodigo = async (request: FastifyRequest, reply: FastifyReply) => {
    const { codigo_2fa } = validarRequest(esquemaCodigoAdmin, request.body);
    const ip = obterIp(request);
    const tokenPendente = request.cookies[LoginPendenteUtil.COOKIE_LOGIN_PENDENTE];
    const administradorId = await LoginPendenteUtil.buscarAdministradorId(tokenPendente);
    const chaveCodigo = `login_admin:codigo:${administradorId}`;

    await limitarTentativas(`login_admin:ip:${ip}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);
    await limitarTentativas(chaveCodigo, MAXIMO_TENTATIVAS_CODIGO, JANELA_TENTATIVAS_SEGUNDOS);

    const administrador = await AdministradorUtil.conferirCodigo2fa(administradorId, codigo_2fa);

    await AuditoriaUtil.registrar(db, {
        administrador_id: administrador.id,
        acao: "entrar",
        entidade: "administradores",
        entidade_id: administrador.id,
        ip,
    });
    await limparTentativas(chaveCodigo);
    await LoginPendenteUtil.encerrar(tokenPendente);
    await SessaoAdminUtil.encerrar(request.cookies[SessaoAdminUtil.COOKIE_SESSAO]);

    const token = await SessaoAdminUtil.criar(administrador.id);

    return reply
        .clearCookie(LoginPendenteUtil.COOKIE_LOGIN_PENDENTE, LoginPendenteUtil.OPCOES_COOKIE)
        .setCookie(SessaoAdminUtil.COOKIE_SESSAO, token, SessaoAdminUtil.OPCOES_COOKIE)
        .send(administrador);
};

export const logout = async (request: FastifyRequest, reply: FastifyReply) => {
    await SessaoAdminUtil.encerrar(request.cookies[SessaoAdminUtil.COOKIE_SESSAO]);

    return reply.clearCookie(SessaoAdminUtil.COOKIE_SESSAO, SessaoAdminUtil.OPCOES_COOKIE).status(204).send();
};

export const getSessao = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(request.administrador);
};
