import type { FastifyInstance } from "fastify";

import * as ArquivoController from "./arquivo.controller";

/** Faz o papel das URLs pré-assinadas do S3; registrada só em desenvolvimento, com o armazenamento local. */
export const rotasArquivosLocais = async (app: FastifyInstance) => {
    app.get("/arquivos-locais/*", ArquivoController.get);
};
