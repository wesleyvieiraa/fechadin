import { type FiltrosPosts, montarCaminhoPost, somarDias, somarMeses, type SugestaoPost } from "@fechadin/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarApp } from "../../app";
import { db } from "../../db/conexao";
import { auditorias, blogAcessos, blogPosts, blogPublicacoes, blogSugestoes, blogTemas } from "../../db/schema";
import { filaAgendados, filaIa } from "../../filas/filas";
import { limparPublicacaoFalsa, publicacaoFalsa } from "../../integracoes/publicacao-site/publicacao-site.falso";
import { CONTEUDO, POST, publicarPost } from "../../utils/testes/blog";
import { criarSessaoAdmin } from "../../utils/testes/criar-sessao-admin";
import { limparDados } from "../../utils/testes/limpar-dados";
import * as PostUtil from "./post.util";

const FILTROS: FiltrosPosts = {
    busca: "",
    page: 1,
    rows: 15,
    situacao: "todas",
    ordenar_por: "titulo",
    direcao: "asc",
};

const TEMA = { titulo: "Quanto cobrar por pintura", palavra_chave: "preço pintura", ramo: null, observacoes: "" };

let app: FastifyInstance;
let cabecalhos: Record<string, string>;

const enviar = (method: "GET" | "POST" | "PATCH" | "DELETE", caminho: string, payload?: object) => {
    return app.inject({ method, url: `/admin/blog${caminho}`, headers: cabecalhos, payload });
};

const buscarGravado = async (postId: string) => {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, postId));

    return post!;
};

const sugerir = async (postId: string, dados: Partial<typeof blogSugestoes.$inferInsert>) => {
    const [sugestao] = await db
        .insert(blogSugestoes)
        .values({ post_id: postId, tipo: "manter", motivo: "Continua certo.", ...dados })
        .returning();

    return sugestao!.id;
};

const lerSite = async () => (await app.inject({ method: "GET", url: "/site/blog/posts" })).json();

beforeAll(async () => {
    app = await criarApp();
});

afterAll(() => app.close());

beforeEach(async () => {
    await limparDados();
    limparPublicacaoFalsa();
    ({ cabecalhos } = await criarSessaoAdmin());
});

describe("permissões", () => {
    it("exige a permissão de cada ação e deixa o site ler sem sessão", async () => {
        const post = await publicarPost();
        const suporte = await criarSessaoAdmin("Suporte");
        const leitor = await criarSessaoAdmin("Suporte", { "blog.visualizar": true, "blog.editar": true });

        cabecalhos = suporte.cabecalhos;
        expect((await enviar("POST", "/posts/list", FILTROS)).statusCode).toBe(403);

        cabecalhos = leitor.cabecalhos;
        expect((await enviar("POST", "/posts/list", FILTROS)).statusCode).toBe(200);
        expect((await enviar("POST", `/posts/${post.id}/arquivar`, { redirecionar_para: null })).statusCode).toBe(403);
        expect((await enviar("POST", "/publicacoes")).statusCode).toBe(403);

        cabecalhos = {};
        expect((await enviar("GET", "/temas")).statusCode).toBe(401);
        expect((await app.inject({ method: "GET", url: "/site/blog/posts" })).statusCode).toBe(200);
    });
});

describe("posts", () => {
    it("cria, edita e só muda o site ao publicar", async () => {
        const criado = (await enviar("POST", "/posts", POST)).json();

        expect(criado).toMatchObject({ status: "rascunho", publicado_em: null, revisar_em: null });
        expect((await lerSite()).posts).toEqual([]);

        const publicado = (await enviar("POST", `/posts/${criado.id}/publicar`)).json();

        expect(publicado).toMatchObject({
            status: "publicado",
            tem_alteracoes: false,
            revisar_em: somarMeses(PostUtil.obterHoje(), 12),
        });
        expect((await lerSite()).posts).toEqual([
            {
                ...CONTEUDO,
                endereco: POST.endereco,
                publicado_em: PostUtil.obterHoje(),
                atualizado_em: PostUtil.obterHoje(),
            },
        ]);

        const editado = (
            await enviar("PATCH", `/posts/${criado.id}`, { ...POST, titulo: "Outro título para o post" })
        ).json();

        expect(editado.tem_alteracoes).toBe(true);
        expect((await lerSite()).posts[0].titulo).toBe(CONTEUDO.titulo);

        const descartado = (await enviar("POST", `/posts/${criado.id}/descartar`)).json();

        expect(descartado).toMatchObject({ titulo: CONTEUDO.titulo, tem_alteracoes: false });

        const acoes = (await db.select().from(auditorias)).map(({ acao }) => acao);

        expect(acoes).toEqual(["criar", "publicar", "editar", "editar"]);
    });

    it("trava o endereço depois de publicado e não repete endereço", async () => {
        const post = await publicarPost();

        expect((await enviar("PATCH", `/posts/${post.id}`, { ...POST, endereco: "outro-endereco" })).statusCode).toBe(
            422,
        );
        expect((await enviar("POST", "/posts", POST)).statusCode).toBe(422);
    });

    it("não publica com link quebrado nem sem alterações", async () => {
        const quebrado = { ...POST, blocos: [{ tipo: "paragrafo", texto: "Veja [isto](/blog/nao-existe/)." }] };
        const criado = (await enviar("POST", "/posts", quebrado)).json();
        const resposta = await enviar("POST", `/posts/${criado.id}/publicar`);

        expect(resposta.statusCode).toBe(422);
        expect(resposta.json().errors[0]).toContain("/blog/nao-existe/");

        const post = await publicarPost({ endereco: "outro-post" });

        expect((await enviar("POST", `/posts/${post.id}/publicar`)).statusCode).toBe(422);
        expect(await db.select().from(blogPublicacoes)).toHaveLength(0);
    });

    it("recusa link externo e campo vazio no schema", async () => {
        const externo = { ...POST, blocos: [{ tipo: "paragrafo", texto: "[x](https://outro.com)" }] };

        expect((await enviar("POST", "/posts", externo)).statusCode).toBe(422);
        expect((await enviar("POST", "/posts", { ...POST, titulo: "" })).statusCode).toBe(422);
    });

    it("lista com contagens, atrasados, busca sem acento e acessos dos últimos 90 dias", async () => {
        const hoje = PostUtil.obterHoje();
        const atrasado = await publicarPost({ titulo: "Orçamento de reforma sem susto", endereco: "reforma" });

        await publicarPost();
        await enviar("POST", "/posts", { ...POST, endereco: "rascunho" });
        await db.update(blogPosts).set({ revisar_em: hoje }).where(eq(blogPosts.id, atrasado.id));
        await db.insert(blogAcessos).values([
            { post_id: atrasado.id, dia: somarDias(hoje, -1), cliques: 3, impressoes: 30, posicao: 4 },
            { post_id: atrasado.id, dia: somarDias(hoje, -2), cliques: 1, impressoes: 10, posicao: 8 },
            { post_id: atrasado.id, dia: somarDias(hoje, -200), cliques: 99, impressoes: 99, posicao: 1 },
        ]);

        const todos = (
            await enviar("POST", "/posts/list", { ...FILTROS, ordenar_por: "cliques", direcao: "desc" })
        ).json();

        expect(todos.contagens).toEqual({ todas: 3, rascunho: 1, publicado: 2, arquivado: 0, revisar: 1 });
        expect(todos.data[0]).toMatchObject({
            id: atrasado.id,
            acessos: { cliques: 4, impressoes: 40, posicao: 5 },
        });

        const buscados = (await enviar("POST", "/posts/list", { ...FILTROS, busca: "orcamento" })).json();
        const revisar = (await enviar("POST", "/posts/list", { ...FILTROS, situacao: "revisar" })).json();

        expect(buscados.data.map(({ id }: { id: string }) => id)).toEqual([atrasado.id]);
        expect(revisar.total).toBe(1);
        expect((await enviar("GET", "/resumo")).json()).toMatchObject({ posts_atrasados: 1, temas_pendentes: 0 });
    });

    it("exclui só o rascunho nunca publicado e devolve o tema para a fila", async () => {
        const publicado = await publicarPost();
        const rascunho = (await enviar("POST", "/posts", { ...POST, endereco: "rascunho" })).json();

        await db
            .insert(blogTemas)
            .values({ titulo: "Tema usado", posicao: 1, usado_em: new Date(), post_id: rascunho.id });

        expect((await enviar("DELETE", `/posts/${publicado.id}`)).statusCode).toBe(422);
        expect((await enviar("DELETE", `/posts/${rascunho.id}`)).statusCode).toBe(204);
        expect((await enviar("GET", "/temas")).json()).toHaveLength(1);
    });

    it("muda o prazo de revisão só do publicado", async () => {
        const publicado = await publicarPost();
        const rascunho = (await enviar("POST", "/posts", { ...POST, endereco: "rascunho" })).json();
        const prazo = { revisar_em: "2028-01-10" };

        expect((await enviar("PATCH", `/posts/${publicado.id}/prazo`, prazo)).json().revisar_em).toBe("2028-01-10");
        expect((await enviar("PATCH", `/posts/${rascunho.id}/prazo`, prazo)).statusCode).toBe(422);
    });
});

describe("arquivar", () => {
    const criarComLink = async () => {
        const antigo = await publicarPost({ endereco: "antigo" });
        const caminho = montarCaminhoPost(antigo.endereco);
        const outro = await publicarPost({
            endereco: "outro",
            titulo: "Post que cita o antigo",
            blocos: [{ tipo: "paragrafo", texto: `Leia [o antigo](${caminho}).` }],
        });

        return { antigo, outro };
    };

    it("exige destino quando outro post tem link, tira do site e redireciona", async () => {
        const { antigo, outro } = await criarComLink();
        const semDestino = await enviar("POST", `/posts/${antigo.id}/arquivar`, { redirecionar_para: null });

        expect(semDestino.statusCode).toBe(422);
        expect(semDestino.json().errors[0]).toContain("Post que cita o antigo");
        expect((await enviar("GET", `/posts/${antigo.id}`)).json().citado_por).toEqual([
            { id: outro.id, titulo: "Post que cita o antigo" },
        ]);

        for (const destino of ["/", "/blog/antigo/", "/nao-existe/", "https://outro.com/"]) {
            const recusado = await enviar("POST", `/posts/${antigo.id}/arquivar`, { redirecionar_para: destino });

            expect(recusado.statusCode, destino).toBeGreaterThanOrEqual(400);
        }

        const arquivado = await enviar("POST", `/posts/${antigo.id}/arquivar`, { redirecionar_para: "/blog/outro/" });

        expect(arquivado.json()).toMatchObject({ status: "arquivado", revisar_em: null });

        const site = await lerSite();

        expect(site.posts).toHaveLength(1);
        expect(site.redirecionamentos).toEqual([{ de: "/blog/antigo/", para: "/blog/outro/" }]);
    });

    it("leva os redirecionamentos antigos direto ao novo destino", async () => {
        const { antigo, outro } = await criarComLink();

        await enviar("POST", `/posts/${antigo.id}/arquivar`, { redirecionar_para: "/blog/outro/" });
        await enviar("POST", `/posts/${outro.id}/arquivar`, { redirecionar_para: "/precos/" });

        expect((await lerSite()).redirecionamentos).toEqual(
            expect.arrayContaining([
                { de: "/blog/antigo/", para: "/precos/" },
                { de: "/blog/outro/", para: "/precos/" },
            ]),
        );
    });

    it("volta como rascunho com o mesmo endereço", async () => {
        const post = await publicarPost();

        await enviar("POST", `/posts/${post.id}/arquivar`, { redirecionar_para: null });
        expect((await enviar("PATCH", `/posts/${post.id}`, POST)).statusCode).toBe(422);
        expect((await enviar("POST", `/posts/${post.id}/desarquivar`)).json()).toMatchObject({
            status: "rascunho",
            endereco: POST.endereco,
        });
        expect((await enviar("DELETE", `/posts/${post.id}`)).statusCode).toBe(422);
        expect((await enviar("POST", `/posts/${post.id}/publicar`)).json().status).toBe("publicado");
    });
});

describe("temas", () => {
    it("cria no fim da fila, edita, reordena e exclui", async () => {
        await enviar("POST", "/temas", TEMA);

        const [primeiro, segundo] = (await enviar("POST", "/temas", { ...TEMA, titulo: "Segundo tema" })).json();

        expect(primeiro.titulo).toBe(TEMA.titulo);

        const ordenados = await enviar("POST", "/temas/ordenar", { tema_ids: [segundo.id, primeiro.id] });

        expect(ordenados.json().map(({ id }: { id: string }) => id)).toEqual([segundo.id, primeiro.id]);
        expect((await enviar("POST", "/temas/ordenar", { tema_ids: [segundo.id] })).statusCode).toBe(422);

        const editados = (await enviar("PATCH", `/temas/${segundo.id}`, { ...TEMA, ramo: "pintura" })).json();

        expect(editados[0].ramo).toBe("pintura");
        expect((await enviar("DELETE", `/temas/${segundo.id}`)).statusCode).toBe(204);
        expect((await enviar("GET", "/temas")).json()).toHaveLength(1);
    });

    it("gera um job por tema e recusa o segundo pedido", async () => {
        const [tema] = (await enviar("POST", "/temas", TEMA)).json();

        expect((await enviar("POST", `/temas/${tema.id}/gerar`)).json()[0].gerando).toBe(true);
        expect((await enviar("POST", `/temas/${tema.id}/gerar`)).statusCode).toBe(422);
        expect(await filaIa.getWaitingCount()).toBe(1);
    });
});

describe("sugestões", () => {
    it("manter dobra o prazo até 24 meses e conferir repete o intervalo", async () => {
        const post = await publicarPost();
        const hoje = PostUtil.obterHoje();

        await enviar("POST", `/sugestoes/${await sugerir(post.id, { tipo: "conferir" })}/aceitar`);
        expect((await buscarGravado(post.id)).revisar_em).toBe(somarMeses(hoje, 12));

        for (let i = 0; i < 2; i += 1) {
            await enviar("POST", `/sugestoes/${await sugerir(post.id, { tipo: "manter" })}/aceitar`);
        }

        expect(await buscarGravado(post.id)).toMatchObject({
            intervalo_revisao_meses: 24,
            revisar_em: somarMeses(hoje, 24),
        });
        expect(publicacaoFalsa.disparos).toBe(0);
        expect(await db.select().from(blogPublicacoes)).toHaveLength(0);
    });

    it("atualizar só carrega o texto e recusa cobrir uma edição não publicada", async () => {
        const post = await publicarPost();
        const novo = { ...CONTEUDO, titulo: "Título novo sugerido pela IA" };
        const sugestaoId = await sugerir(post.id, { tipo: "atualizar", conteudo: novo, afirmacoes: ["Lata a R$ 400"] });

        await enviar("PATCH", `/posts/${post.id}`, { ...POST, resumo: "Um resumo que eu estava escrevendo." });
        expect((await enviar("POST", `/sugestoes/${sugestaoId}/aceitar`)).statusCode).toBe(422);

        await enviar("POST", `/posts/${post.id}/descartar`);

        const pendentes: SugestaoPost[] = (await enviar("GET", "/sugestoes")).json();

        expect(pendentes[0]).toMatchObject({ conteudo: novo, conteudo_atual: CONTEUDO });
        expect((await enviar("POST", `/sugestoes/${sugestaoId}/aceitar`)).json()).toEqual([]);
        expect((await enviar("GET", `/posts/${post.id}`)).json()).toMatchObject({
            titulo: novo.titulo,
            tem_alteracoes: true,
            afirmacoes: ["Lata a R$ 400"],
        });
        expect((await lerSite()).posts[0].titulo).toBe(CONTEUDO.titulo);
    });

    it("juntar publica o destino, arquiva o post e pede um deploy só", async () => {
        const destino = await publicarPost({ endereco: "destino" });
        const post = await publicarPost({ endereco: "repetido" });
        const conteudo = { ...CONTEUDO, titulo: "Os dois textos em um só" };
        const sugestaoId = await sugerir(post.id, { tipo: "juntar", conteudo, destino_id: destino.id });

        await db.update(blogSugestoes).set({ criado_em: new Date(Date.now() + 1000) });
        expect((await enviar("POST", `/sugestoes/${sugestaoId}/aceitar`)).statusCode).toBe(200);

        const site = await lerSite();

        expect(site.posts.map(({ titulo }: { titulo: string }) => titulo)).toEqual([conteudo.titulo]);
        expect(site.redirecionamentos).toEqual([{ de: "/blog/repetido/", para: "/blog/destino/" }]);
        expect(await db.select().from(blogPublicacoes)).toHaveLength(1);
        expect((await db.select().from(blogSugestoes))[0]!.situacao).toBe("aceita");
    });

    it("juntar desfaz tudo quando o destino mudou depois da sugestão", async () => {
        const destino = await publicarPost({ endereco: "destino" });
        const post = await publicarPost({ endereco: "repetido" });
        const sugestaoId = await sugerir(post.id, { tipo: "juntar", conteudo: CONTEUDO, destino_id: destino.id });

        await db.update(blogSugestoes).set({ criado_em: new Date(Date.now() - 60_000) });

        expect((await enviar("POST", `/sugestoes/${sugestaoId}/aceitar`)).statusCode).toBe(422);
        expect((await lerSite()).posts).toHaveLength(2);
        expect((await enviar("GET", "/sugestoes")).json()).toHaveLength(1);
    });

    it("recusar mantém o post, renova o prazo e não decide duas vezes", async () => {
        const post = await publicarPost();
        const sugestaoId = await sugerir(post.id, { tipo: "arquivar" });

        await db.update(blogPosts).set({ revisar_em: "2026-01-01" });
        expect((await enviar("POST", `/sugestoes/${sugestaoId}/recusar`)).json()).toEqual([]);
        expect(await buscarGravado(post.id)).toMatchObject({
            status: "publicado",
            revisar_em: somarMeses(PostUtil.obterHoje(), 12),
        });
        expect((await enviar("POST", `/sugestoes/${sugestaoId}/aceitar`)).statusCode).toBe(422);
    });

    it("publicar outra versão fecha a sugestão antiga", async () => {
        const post = await publicarPost();

        await sugerir(post.id, { tipo: "atualizar", conteudo: CONTEUDO });
        await enviar("PATCH", `/posts/${post.id}`, { ...POST, titulo: "Título que eu mesmo mudei" });
        await enviar("POST", `/posts/${post.id}/publicar`);

        expect((await enviar("GET", "/sugestoes")).json()).toEqual([]);
    });
});

describe("publicação do site", () => {
    it("sem configuração grava o texto e não pede o deploy", async () => {
        publicacaoFalsa.configurado = false;

        const criado = (await enviar("POST", "/posts", POST)).json();

        expect((await enviar("POST", `/posts/${criado.id}/publicar`)).statusCode).toBe(200);
        expect((await enviar("GET", "/resumo")).json()).toMatchObject({
            publicacao_configurada: false,
            ultima_publicacao: null,
        });
        expect((await enviar("POST", "/publicacoes")).statusCode).toBe(422);
    });

    it("publica de novo e mostra quem pediu", async () => {
        expect((await enviar("POST", "/publicacoes")).json()).toMatchObject({
            situacao: "em_andamento",
            administrador_nome: "Administrador de teste",
        });
        expect(await filaAgendados.getWaitingCount()).toBe(1);
    });
});
