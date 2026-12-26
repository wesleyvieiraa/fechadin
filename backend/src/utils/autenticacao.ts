import {
    type AdministradorLogado,
    type ChaveFuncionalidade,
    NOMES_FUNCIONALIDADE,
    type PapelUsuario,
    type PermissaoAdmin,
    PERMISSOES_ADMIN,
    type UsuarioLogado,
} from "@fechadin/shared";
import type { FastifyRequest } from "fastify";

import { db } from "../db/conexao";
import * as SessaoUsuarioUtil from "../modulos/autenticacao/sessao-usuario.util";
import * as SessaoAdminUtil from "../modulos/autenticacao-admin/sessao-admin.util";
import * as FuncionalidadeUtil from "../modulos/planos/funcionalidade.util";
import { complementarContexto } from "./contexto-execucao";
import { ErroApi } from "./erros";
import { METODOS_LEITURA } from "./requisicao";

declare module "fastify" {
    interface FastifyRequest {
        /** Preenchido por `autenticarAdmin`; só existe nas rotas protegidas de `/admin`. */
        administrador: AdministradorLogado;
        /** Preenchido por `autenticarUsuario`; só existe nas rotas protegidas de `/web`. */
        usuario: UsuarioLogado;
    }

    interface FastifyContextConfig {
        /** Marca como leitura a rota `POST` que não altera nada, para a sessão de suporte só para ver. */
        leitura?: boolean;
        /** Libera a rota para quem ainda não trocou a senha provisória. */
        aceita_senha_provisoria?: boolean;
    }
}

/** `true` quando a requisição só lê: método de leitura, listagem (`/list`) ou rota marcada com `leitura`. */
export const ehLeitura = (request: FastifyRequest): boolean => {
    return (
        METODOS_LEITURA.includes(request.method) ||
        request.routeOptions.url?.endsWith("/list") === true ||
        request.routeOptions.config.leitura === true
    );
};

/** Preenche `request.administrador` a partir do cookie de sessão; lança 401 sem sessão válida. */
export const autenticarAdmin = async (request: FastifyRequest) => {
    const administrador = await SessaoAdminUtil.buscarAdministrador(request.cookies[SessaoAdminUtil.COOKIE_SESSAO]);

    if (!administrador) {
        throw new ErroApi(401, "Sua sessão terminou. Entre de novo.");
    }

    request.administrador = administrador;
};

/**
 * Preenche `request.usuario` a partir do cookie de sessão; lança 401 sem sessão válida e 403 na alteração
 * feita por sessão de suporte só para ver ou, fora da rota marcada, por quem ainda usa a senha provisória.
 */
export const autenticarUsuario = async (request: FastifyRequest) => {
    const usuario = await SessaoUsuarioUtil.buscarUsuario(request.cookies[SessaoUsuarioUtil.COOKIE_SESSAO]);

    if (!usuario) {
        throw new ErroApi(401, "Sua sessão terminou. Entre de novo.");
    }

    if (usuario.suporte?.somente_leitura && !ehLeitura(request)) {
        throw new ErroApi(403, "Sessão de suporte só para ver: nada pode ser alterado.");
    }

    const trocaPendente = usuario.senha_provisoria && !usuario.suporte;

    if (trocaPendente && !ehLeitura(request) && !request.routeOptions.config.aceita_senha_provisoria) {
        throw new ErroApi(403, "Crie sua senha antes de continuar.");
    }

    request.usuario = usuario;
    complementarContexto({ empresa_id: usuario.empresa_id });
};

/** Cria um preHandler que lança 403 quando o administrador não tem nenhuma das permissões. */
export const exigirPermissao = (primeira: PermissaoAdmin, ...outras: PermissaoAdmin[]) => {
    return async ({ administrador }: FastifyRequest) => {
        if (![primeira, ...outras].some((permissao) => administrador.permissoes.includes(permissao))) {
            throw new ErroApi(403, `Seu acesso não inclui: ${PERMISSOES_ADMIN[primeira].rotulo}.`);
        }
    };
};

/** Cria um preHandler que lança 403 quando o papel do usuário na empresa não está na lista. */
export const exigirPapelUsuario = (...papeis: PapelUsuario[]) => {
    return async (request: FastifyRequest) => {
        if (!papeis.includes(request.usuario.papel)) {
            throw new ErroApi(403, "Só o dono da conta pode fazer isso.");
        }
    };
};

/** Cria um preHandler que lança 403, com a `funcionalidade`, quando o plano da empresa não a libera. */
export const exigirFuncionalidade = (chave: ChaveFuncionalidade) => {
    return async (request: FastifyRequest) => {
        if (!(await FuncionalidadeUtil.pode(db, request.usuario.empresa_id, chave))) {
            throw new ErroApi(403, `Seu plano não inclui: ${NOMES_FUNCIONALIDADE[chave]}.`, chave);
        }
    };
};
