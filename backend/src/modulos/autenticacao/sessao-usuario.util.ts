import type { CookieSerializeOptions } from "@fastify/cookie";
import { PermissaoAdmin, type UsuarioLogado } from "@fechadin/shared";
import type { FastifyReply } from "fastify";

import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { obterVisitante } from "../../utils/requisicao";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";
import * as AdministradorUtil from "../autenticacao-admin/administrador.util";
import * as RegistroAcessoUtil from "../privacidade/registro-acesso.util";
import * as UsuarioUtil from "./usuario.util";

const DURACAO_SESSAO_SEGUNDOS = 30 * 24 * 60 * 60;
const DURACAO_SESSAO_SUPORTE_SEGUNDOS = 60 * 60;

export const COOKIE_SESSAO = "fechadin_sessao";

const OPCOES_COOKIE: CookieSerializeOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/web",
    maxAge: DURACAO_SESSAO_SEGUNDOS,
};

/** Administrador que abriu a sessão pelo "Entrar como cliente". */
export type SuporteSessao = {
    administrador_id: string;
    somente_leitura: boolean;
};

type Sessao = {
    usuario_id: string;
    /** Resumo do hash da senha: trocar a senha invalida todas as sessões abertas. */
    marca_senha: string;
    suporte?: SuporteSessao & { termina_em: string };
};

/** O Redis guarda só o hash do token: quem lê o Redis não consegue montar o cookie. */
const montarChave = (token: string) => `sessao_usuario:${gerarHashSha256(token)}`;

const encerrar = async (token?: string) => {
    if (token) {
        await redis.del(montarChave(token));
    }
};

/**
 * Encerra a sessão anterior do navegador, cria outra e grava o cookie na resposta. Com `suporte`, a sessão
 * dura uma hora e fica ligada ao administrador; sem ele, o login entra nos registros de acesso. Devolve o token
 * gravado no cookie.
 */
export const abrir = async (reply: FastifyReply, usuarioId: string, suporte?: SuporteSessao) => {
    const usuario = await UsuarioUtil.buscarCredenciaisPorId(usuarioId);

    if (!usuario) {
        throw new Error("Usuário da sessão não encontrado.");
    }

    const duracaoSegundos = suporte ? DURACAO_SESSAO_SUPORTE_SEGUNDOS : DURACAO_SESSAO_SEGUNDOS;
    const token = gerarToken();
    const sessao: Sessao = {
        usuario_id: usuario.id,
        marca_senha: gerarHashSha256(usuario.senha_hash),
        suporte: suporte && {
            ...suporte,
            termina_em: new Date(Date.now() + duracaoSegundos * 1000).toISOString(),
        },
    };

    await encerrar(reply.request.cookies[COOKIE_SESSAO]);
    await redis.set(montarChave(token), JSON.stringify(sessao), "EX", duracaoSegundos);

    reply.setCookie(COOKIE_SESSAO, token, { ...OPCOES_COOKIE, maxAge: duracaoSegundos });

    if (!suporte) {
        await RegistroAcessoUtil.registrar({
            empresa_id: usuario.empresa_id,
            usuario_id: usuario.id,
            ...obterVisitante(reply.request),
        });
    }

    return token;
};

/** Encerra a sessão do navegador e apaga o cookie. */
export const fechar = async (reply: FastifyReply) => {
    await encerrar(reply.request.cookies[COOKIE_SESSAO]);

    reply.clearCookie(COOKIE_SESSAO, OPCOES_COOKIE);
};

/** Dados do suporte; `undefined` quando o administrador não existe mais ou perdeu a permissão do modo. */
const buscarSuporte = async (
    suporte: NonNullable<Sessao["suporte"]>,
): Promise<UsuarioLogado["suporte"] | undefined> => {
    const administrador = await AdministradorUtil.buscarLogado(suporte.administrador_id);
    const permissao = suporte.somente_leitura
        ? PermissaoAdmin.CLIENTES_ENTRAR
        : PermissaoAdmin.CLIENTES_ENTRAR_EDITANDO;

    if (!administrador?.permissoes.includes(permissao)) {
        return undefined;
    }

    return {
        administrador_id: administrador.id,
        administrador_nome: administrador.nome,
        somente_leitura: suporte.somente_leitura,
        termina_em: suporte.termina_em,
    };
};

/**
 * Usuário da sessão; `undefined` com sessão vencida, senha trocada, usuário excluído ou, na sessão de suporte,
 * administrador excluído ou sem a permissão.
 */
export const buscarUsuario = async (token?: string): Promise<UsuarioLogado | undefined> => {
    const conteudo = token ? await redis.get(montarChave(token)) : null;

    if (!conteudo) {
        return undefined;
    }

    const sessao = JSON.parse(conteudo) as Sessao;
    const usuario = await UsuarioUtil.buscarCredenciaisPorId(sessao.usuario_id);

    if (!usuario || gerarHashSha256(usuario.senha_hash) !== sessao.marca_senha) {
        return undefined;
    }

    const logado = await UsuarioUtil.buscarLogado(usuario.id);

    if (!logado || !sessao.suporte) {
        return logado;
    }

    const suporte = await buscarSuporte(sessao.suporte);

    return suporte ? { ...logado, suporte } : undefined;
};
