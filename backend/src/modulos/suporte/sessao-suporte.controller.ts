import { esquemaConviteSuporte, esquemaEntradaSuporte } from "@fechadin/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { ErroApi } from "../../utils/erros";
import { limitarTentativas, obterIp } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as SessaoUsuarioUtil from "../autenticacao/sessao-usuario.util";
import { esquemaParametrosEmpresa } from "../empresas/empresas.schemas";
import * as SessaoSuporteUtil from "./sessao-suporte.util";

const JANELA_TENTATIVAS_SEGUNDOS = 15 * 60;
const MAXIMO_TENTATIVAS_IP = 30;

export const entrarComoCliente = async (request: FastifyRequest, reply: FastifyReply) => {
    const { empresa_id } = validarRequest(esquemaParametrosEmpresa, request.params);
    const dados = validarRequest(esquemaEntradaSuporte, request.body);

    const convite = await SessaoSuporteUtil.criarConvite(request.administrador, empresa_id, dados, obterIp(request));

    return reply.send(convite);
};

export const abrirSessao = async (request: FastifyRequest, reply: FastifyReply) => {
    const { token } = validarRequest(esquemaConviteSuporte, request.body);

    await limitarTentativas(`suporte:ip:${obterIp(request)}`, MAXIMO_TENTATIVAS_IP, JANELA_TENTATIVAS_SEGUNDOS);

    const { usuario_id, ...suporte } = await SessaoSuporteUtil.consumirConvite(token);

    const tokenSessao = await SessaoUsuarioUtil.abrir(reply, usuario_id, suporte);
    const usuario = await SessaoUsuarioUtil.buscarUsuario(tokenSessao);

    if (!usuario) {
        await SessaoUsuarioUtil.fechar(reply);

        throw new ErroApi(403, "Seu acesso não permite mais entrar como este cliente.");
    }

    return reply.send(usuario);
};
