import type { CookieSerializeOptions } from "@fastify/cookie";
import { type AdministradorLogado, DIAS_NAVEGADOR_CONFIAVEL } from "@fechadin/shared";

import { redis } from "../../config/redis";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";
import * as AdministradorUtil from "./administrador.util";
import * as SessaoAdminUtil from "./sessao-admin.util";

const VALIDADE_SEGUNDOS = DIAS_NAVEGADOR_CONFIAVEL * 24 * 60 * 60;
const SEPARADOR = "|";

/** Cookie que dispensa a etapa do código; sozinho, sem a senha, não dá acesso a nenhuma rota. */
export const COOKIE_NAVEGADOR_CONFIAVEL = "fechadin_admin_navegador";

export const OPCOES_COOKIE: CookieSerializeOptions = {
    ...SessaoAdminUtil.OPCOES_COOKIE,
    path: "/admin/login",
    maxAge: VALIDADE_SEGUNDOS,
};

const montarChave = (token: string) => `navegador_admin:${gerarHashSha256(token)}`;

/** Guarda o navegador como confiável para o administrador e devolve o token que vai no cookie. */
export const criar = async (administradorId: string): Promise<string> => {
    const token = gerarToken();
    const valor = `${administradorId}${SEPARADOR}${Date.now()}`;

    await redis.set(montarChave(token), valor, "EX", VALIDADE_SEGUNDOS);

    return token;
};

/**
 * Devolve o administrador quando o navegador é confiável para ele; `undefined` sem cookie, com o de outra conta,
 * vencido ou criado antes da última troca de senha ou de 2FA.
 */
export const buscarAdministrador = async (
    administradorId: string,
    token?: string,
): Promise<AdministradorLogado | undefined> => {
    const valor = token ? await redis.get(montarChave(token)) : null;
    const [donoId, criadoEm = "0"] = valor?.split(SEPARADOR) ?? [];

    if (donoId !== administradorId) {
        return undefined;
    }

    return AdministradorUtil.buscarLogado(administradorId, new Date(Number(criadoEm)));
};

export const encerrar = async (token?: string) => {
    if (token) {
        await redis.del(montarChave(token));
    }
};
