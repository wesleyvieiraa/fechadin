import type { FastifyReply, FastifyRequest } from "fastify";

import { limitarTentativas } from "../../utils/requisicao";
import { validarRequest } from "../../utils/validacao";
import * as EnderecoUtil from "./endereco.util";
import { esquemaParametrosCep } from "./enderecos.schemas";

const JANELA_SEGUNDOS = 15 * 60;
const MAXIMO_CONSULTAS = 60;

export const getPorCep = async (request: FastifyRequest, reply: FastifyReply) => {
    const { cep } = validarRequest(esquemaParametrosCep, request.params);

    await limitarTentativas(`cep:empresa:${request.usuario.empresa_id}`, MAXIMO_CONSULTAS, JANELA_SEGUNDOS);

    return reply.send(await EnderecoUtil.buscarPorCep(cep));
};
