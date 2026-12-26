import type { CookieSerializeOptions } from "@fastify/cookie";
import type { AdministradorLogado } from "@fechadin/shared";

import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as AdministradorUtil from "./administrador.util";

const DURACAO_SESSAO_SEGUNDOS = 12 * 60 * 60;
const SEPARADOR = "|";

export const COOKIE_SESSAO = "fechadin_admin";

export const OPCOES_COOKIE: CookieSerializeOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: DURACAO_SESSAO_SEGUNDOS,
};

/** O Redis guarda só o hash do token: quem lê o Redis não consegue montar o cookie. */
const montarChave = (token: string) => `sessao_admin:${gerarHashSha256(token)}`;

/** Grava a sessão no Redis e devolve o token que vai no cookie. */
export const criar = async (administradorId: string): Promise<string> => {
    const token = gerarToken();

    const valor = `${administradorId}${SEPARADOR}${Date.now()}`;

    await redis.set(montarChave(token), valor, "EX", DURACAO_SESSAO_SEGUNDOS);

    return token;
};

/** Lê o administrador no banco a cada chamada, para mudança de permissão e exclusão valerem na hora. */
export const buscarAdministrador = async (token?: string): Promise<AdministradorLogado | undefined> => {
    const valor = token ? await redis.get(montarChave(token)) : null;

    if (!valor) {
        return undefined;
    }

    const [administradorId, abertaEm = "0"] = valor.split(SEPARADOR);

    return AdministradorUtil.buscarLogado(administradorId!, new Date(Number(abertaEm)));
};

export const encerrar = async (token?: string) => {
    if (token) {
        await redis.del(montarChave(token));
    }
};

/** Registra a entrada na auditoria, encerra a sessão anterior do navegador e devolve o token da nova. */
export const abrir = async (administradorId: string, ip: string, tokenAnterior?: string): Promise<string> => {
    await AuditoriaUtil.registrar(db, {
        administrador_id: administradorId,
        acao: "entrar",
        entidade: "administradores",
        entidade_id: administradorId,
        ip,
    });
    await encerrar(tokenAnterior);

    return criar(administradorId);
};
