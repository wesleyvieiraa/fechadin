import type { FastifyReply, FastifyRequest } from "fastify";

import { lerComAssinatura } from "../../integracoes/armazenamento/local.adapter";
import { ErroApi } from "../../utils/erros";
import { validarRequest } from "../../utils/validacao";
import { esquemaAssinaturaArquivo, esquemaParametrosArquivo } from "./arquivos.schemas";

export const get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { "*": chave } = validarRequest(esquemaParametrosArquivo, request.params);
    const { expira_em, assinatura } = validarRequest(esquemaAssinaturaArquivo, request.query);
    const conteudo = await lerComAssinatura(chave, expira_em, assinatura);

    if (!conteudo) {
        throw new ErroApi(404, "Arquivo não encontrado.");
    }

    return reply.type(chave.endsWith(".pdf") ? "application/pdf" : "image/png").send(conteudo);
};
