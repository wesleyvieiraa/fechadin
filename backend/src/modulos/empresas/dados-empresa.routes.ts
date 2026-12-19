import { TAMANHO_MAXIMO_LOGO_BYTES, TIPOS_LOGO } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import * as DadosEmpresaController from "./dados-empresa.controller";

/** Dados da empresa da sessão. O logo chega como o corpo da requisição, com o tipo da imagem. */
export const rotasDadosEmpresa = async (app: FastifyInstance) => {
    app.addContentTypeParser(
        [...TIPOS_LOGO],
        { parseAs: "buffer", bodyLimit: TAMANHO_MAXIMO_LOGO_BYTES },
        async (_request: unknown, conteudo: Buffer) => conteudo,
    );

    app.get("/empresa", DadosEmpresaController.get);
    app.patch("/empresa/marca", DadosEmpresaController.updateMarca);
    app.patch("/empresa/contato", DadosEmpresaController.updateContato);
    app.patch("/empresa/condicoes", DadosEmpresaController.updateCondicoes);
    app.post("/empresa/corrigir-texto", DadosEmpresaController.corrigirTexto);
    app.post("/empresa/logo", { bodyLimit: TAMANHO_MAXIMO_LOGO_BYTES }, DadosEmpresaController.enviarLogo);
    app.delete("/empresa/logo", DadosEmpresaController.destroyLogo);
    app.post("/empresa/encerrar-assistente", DadosEmpresaController.encerrarAssistente);
};
