import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as BlogController from "./blog.controller";
import * as PostController from "./post.controller";
import * as SugestaoController from "./sugestao.controller";
import * as TemaController from "./tema.controller";

export const rotasBlog = async (app: FastifyInstance) => {
    const visualizar = { preHandler: exigirPermissao(PermissaoAdmin.BLOG_VISUALIZAR) };
    const editar = { preHandler: exigirPermissao(PermissaoAdmin.BLOG_EDITAR) };
    const publicar = { preHandler: exigirPermissao(PermissaoAdmin.BLOG_PUBLICAR) };

    app.get("/blog/resumo", visualizar, BlogController.resumo);
    app.get("/blog/buscas", visualizar, BlogController.listarBuscas);
    app.post("/blog/publicacoes", publicar, BlogController.publicarSite);

    app.post("/blog/posts/list", visualizar, PostController.list);
    app.get("/blog/posts/:post_id", visualizar, PostController.get);
    app.post("/blog/posts", editar, PostController.store);
    app.patch("/blog/posts/:post_id", editar, PostController.update);
    app.delete("/blog/posts/:post_id", editar, PostController.destroy);
    app.post("/blog/posts/:post_id/descartar", editar, PostController.descartar);
    app.patch("/blog/posts/:post_id/prazo", editar, PostController.definirPrazo);
    app.post("/blog/posts/:post_id/publicar", publicar, PostController.publicar);
    app.post("/blog/posts/:post_id/arquivar", publicar, PostController.arquivar);
    app.post("/blog/posts/:post_id/desarquivar", publicar, PostController.desarquivar);

    app.get("/blog/temas", visualizar, TemaController.list);
    app.post("/blog/temas", editar, TemaController.store);
    app.post("/blog/temas/ordenar", editar, TemaController.ordenar);
    app.patch("/blog/temas/:tema_id", editar, TemaController.update);
    app.delete("/blog/temas/:tema_id", editar, TemaController.destroy);
    app.post("/blog/temas/:tema_id/gerar", editar, TemaController.gerar);

    app.get("/blog/sugestoes", visualizar, SugestaoController.list);
    app.post("/blog/sugestoes/:sugestao_id/aceitar", publicar, SugestaoController.aceitar);
    app.post("/blog/sugestoes/:sugestao_id/recusar", publicar, SugestaoController.recusar);
};
