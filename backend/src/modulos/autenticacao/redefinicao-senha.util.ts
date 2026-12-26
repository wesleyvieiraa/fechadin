import type { CanalCodigo } from "@fechadin/shared";

import { redis } from "../../config/redis";
import { ErroApi } from "../../utils/erros";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";

const VALIDADE_TOKEN_SEGUNDOS = 10 * 60;

type Redefinicao = { usuario_id: string; canal: CanalCodigo };

const montarChave = (token: string) => `redefinicao_senha:${gerarHashSha256(token)}`;

/** Token de uso único que autoriza a troca da senha; o Redis guarda só o hash dele. */
export const criarToken = async (redefinicao: Redefinicao): Promise<string> => {
    const token = gerarToken();

    await redis.set(montarChave(token), JSON.stringify(redefinicao), "EX", VALIDADE_TOKEN_SEGUNDOS);

    return token;
};

/** Consome o token; lança 422 quando não existe, venceu ou já foi usado. */
export const consumirToken = async (token: string): Promise<Redefinicao> => {
    const redefinicao = await redis.getdel(montarChave(token));

    if (!redefinicao) {
        throw new ErroApi(422, "A confirmação do código venceu. Peça outro código.");
    }

    return JSON.parse(redefinicao) as Redefinicao;
};
