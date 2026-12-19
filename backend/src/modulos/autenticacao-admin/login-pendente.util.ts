import type { CookieSerializeOptions } from "@fastify/cookie";

import { redis } from "../../config/redis";
import { ErroApi } from "../../utils/erros";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";
import * as SessaoAdminUtil from "./sessao-admin.util";

const VALIDADE_SEGUNDOS = 5 * 60;

/** Cookie que liga a conferência da senha à do código; sozinho não dá acesso a nenhuma rota. */
export const COOKIE_LOGIN_PENDENTE = "fechadin_admin_2fa";

export const OPCOES_COOKIE: CookieSerializeOptions = {
    ...SessaoAdminUtil.OPCOES_COOKIE,
    path: "/admin/login",
    maxAge: VALIDADE_SEGUNDOS,
};

const montarChave = (token: string) => `login_admin_pendente:${gerarHashSha256(token)}`;

/** Guarda quem já acertou a senha e devolve o token que vai no cookie. */
export const criar = async (administradorId: string): Promise<string> => {
    const token = gerarToken();

    await redis.set(montarChave(token), administradorId, "EX", VALIDADE_SEGUNDOS);

    return token;
};

/** Lança 401 quando a senha não foi conferida ou a validade passou. */
export const buscarAdministradorId = async (token?: string): Promise<string> => {
    const administradorId = token ? await redis.get(montarChave(token)) : null;

    if (!administradorId) {
        throw new ErroApi(401, "O tempo para informar o código acabou. Entre com a senha de novo.");
    }

    return administradorId;
};

export const encerrar = async (token?: string) => {
    if (token) {
        await redis.del(montarChave(token));
    }
};
