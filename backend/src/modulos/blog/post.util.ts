import {
    type AcessosPost,
    type BlogPublicado,
    type ConteudoPost,
    type DadosPost,
    ehCaminhoInterno,
    esquemaConteudoPost,
    extrairDiaBrasilia,
    type FiltrosPosts,
    type ListaPosts,
    listarLinks,
    montarCaminhoPost,
    NaturezaPost,
    PAGINAS_SITE,
    type Post,
    type PostResumo,
    SITUACOES_POST,
    type SituacaoPost,
    SituacaoSugestaoPost,
    somarDias,
    somarMeses,
    StatusPost,
} from "@fechadin/shared";
import { and, asc, desc, eq, inArray, isNull, ne, type SQL, sql } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { blogAcessos, blogPosts, blogSugestoes, blogTemas } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as SugestaoUtil from "./sugestao.util";

export type PostGravado = typeof blogPosts.$inferSelect;

const DIAS_ACESSOS = 90;
const CAMINHO_INICIO = "/";

/** Meses até a primeira revisão. */
export const INTERVALOS_REVISAO: Record<NaturezaPost, number> = {
    [NaturezaPost.SENSIVEL]: 6,
    [NaturezaPost.DURADOURO]: 12,
};

export const obterHoje = () => extrairDiaBrasilia(new Date());

const TITULO = sql<string>`${blogPosts.conteudo}->>'titulo'`;
/** Expressão SQL; numa consulta sem junção com outro post. */
export const TEM_ALTERACOES = sql<boolean>`(${blogPosts.status} = ${StatusPost.PUBLICADO} and ${blogPosts.conteudo} is distinct from ${blogPosts.conteudo_publicado})`;

const montarAcessos = () => {
    const inicio = somarDias(obterHoje(), -DIAS_ACESSOS);

    return db
        .select({
            post_id: blogAcessos.post_id,
            cliques: sql<number>`sum(${blogAcessos.cliques})`.mapWith(Number).as("cliques"),
            impressoes: sql<number>`sum(${blogAcessos.impressoes})`.mapWith(Number).as("impressoes"),
            posicao: sql<
                number | null
            >`round(sum(${blogAcessos.posicao} * ${blogAcessos.impressoes}) / nullif(sum(${blogAcessos.impressoes}), 0), 1)::float`.as(
                "posicao",
            ),
        })
        .from(blogAcessos)
        .where(sql`${blogAcessos.dia} >= ${inicio}`)
        .groupBy(blogAcessos.post_id)
        .as("acessos");
};

type LinhaPost = {
    post: PostGravado;
    tem_alteracoes: boolean;
    cliques: number | null;
    impressoes: number | null;
    posicao: number | null;
};

const converterResumo = ({ post, tem_alteracoes, cliques, impressoes, posicao }: LinhaPost): PostResumo => ({
    id: post.id,
    endereco: post.endereco,
    titulo: post.conteudo.titulo,
    status: post.status,
    natureza: post.natureza,
    tem_alteracoes,
    gerado_por_ia: post.gerado_por_ia,
    publicado_em: post.publicado_em?.toISOString() ?? null,
    revisar_em: post.revisar_em,
    acessos: { cliques: cliques ?? 0, impressoes: impressoes ?? 0, posicao },
    atualizado_em: post.atualizado_em.toISOString(),
});

export const condicaoAtrasado = () => {
    return sql`${blogPosts.status} = ${StatusPost.PUBLICADO} and ${blogPosts.revisar_em} <= ${obterHoje()}`;
};

const montarCondicoes = (): Record<SituacaoPost, SQL | undefined> => ({
    todas: undefined,
    rascunho: eq(blogPosts.status, StatusPost.RASCUNHO),
    publicado: eq(blogPosts.status, StatusPost.PUBLICADO),
    arquivado: eq(blogPosts.status, StatusPost.ARQUIVADO),
    revisar: condicaoAtrasado(),
});

const contar = async (condicoes: Record<SituacaoPost, SQL | undefined>) => {
    const [contagens] = await db
        .select(
            Object.fromEntries(
                SITUACOES_POST.map((situacao) => [
                    situacao,
                    sql<number>`count(*) filter (where ${condicoes[situacao] ?? sql`true`})`.mapWith(Number),
                ]),
            ) as Record<SituacaoPost, SQL<number>>,
        )
        .from(blogPosts);

    return contagens as ListaPosts["contagens"];
};

/** Posts com os acessos dos últimos 90 dias; busca pelo título ou pelo endereço. */
export const listar = async (filtros: FiltrosPosts): Promise<ListaPosts> => {
    const acessos = montarAcessos();
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const condicoes = montarCondicoes();
    const colunas = {
        titulo: sql`unaccent(lower(${TITULO}))`,
        atualizado_em: blogPosts.atualizado_em,
        revisar_em: blogPosts.revisar_em,
        cliques: sql`coalesce(${acessos.cliques}, 0)`,
    };
    const consulta = db
        .select({
            post: blogPosts,
            tem_alteracoes: TEM_ALTERACOES,
            cliques: acessos.cliques,
            impressoes: acessos.impressoes,
            posicao: acessos.posicao,
        })
        .from(blogPosts)
        .leftJoin(acessos, eq(acessos.post_id, blogPosts.id))
        .where(
            and(
                condicoes[filtros.situacao],
                filtros.busca
                    ? sql`(${contemTexto(TITULO, filtros.busca)} or ${contemTexto(blogPosts.endereco, filtros.busca)})`
                    : undefined,
            ),
        )
        .orderBy(sql`${ordenar(colunas[filtros.ordenar_por])} nulls last`, asc(blogPosts.id))
        .$dynamic();

    const [pagina, contagens] = await Promise.all([paginar(consulta, filtros), contar(condicoes)]);

    return { ...pagina, data: pagina.data.map(converterResumo), contagens };
};

export const buscarAcessos = async (postId: string): Promise<AcessosPost> => {
    const acessos = montarAcessos();
    const [registro] = await db.select().from(acessos).where(eq(acessos.post_id, postId));

    return {
        cliques: registro?.cliques ?? 0,
        impressoes: registro?.impressoes ?? 0,
        posicao: registro?.posicao ?? null,
    };
};

export const listarNoAr = (transacao: Db | Transacao) => {
    return transacao.select().from(blogPosts).where(eq(blogPosts.status, StatusPost.PUBLICADO));
};

/** Posts no ar, menos o próprio, que têm link para `endereco`. */
const listarCitacoes = async (transacao: Db | Transacao, { id, endereco }: Pick<PostGravado, "id" | "endereco">) => {
    const publicados = await listarNoAr(transacao);
    const caminho = montarCaminhoPost(endereco);

    return publicados
        .filter((outro) => outro.id !== id && listarLinks(outro.conteudo_publicado?.blocos ?? []).includes(caminho))
        .map((outro) => ({ id: outro.id, titulo: outro.conteudo.titulo }));
};

/** Lança `ErroApi` 404 quando não existe. */
export const buscar = async (postId: string): Promise<Post> => {
    const [registro] = await db
        .select({ post: blogPosts, tem_alteracoes: TEM_ALTERACOES })
        .from(blogPosts)
        .where(eq(blogPosts.id, postId));

    if (!registro) {
        throw new ErroApi(404, "Post não encontrado.");
    }

    const { post, tem_alteracoes } = registro;
    const [acessos, citadoPor, sugestao] = await Promise.all([
        buscarAcessos(post.id),
        listarCitacoes(db, post),
        SugestaoUtil.buscarPendente(post.id),
    ]);

    return {
        ...converterResumo({ post, tem_alteracoes, ...acessos }),
        conteudo: post.conteudo,
        conteudo_publicado: post.conteudo_publicado,
        afirmacoes: post.afirmacoes,
        redirecionar_para: post.redirecionar_para,
        citado_por: citadoPor,
        sugestao,
    };
};

/** Dados do post gravados na auditoria; o texto inteiro serve de histórico. */
export const resumir = (post: PostGravado) => ({
    nome: post.conteudo.titulo,
    endereco: post.endereco,
    status: post.status,
    natureza: post.natureza,
    revisar_em: post.revisar_em,
    redirecionar_para: post.redirecionar_para,
    conteudo: post.conteudo,
});

/** Trava a linha até o fim da transação; lança `ErroApi` 404 quando não existe. */
export const travar = async (transacao: Transacao, postId: string): Promise<PostGravado> => {
    const [post] = await transacao.select().from(blogPosts).where(eq(blogPosts.id, postId)).for("update");

    if (!post) {
        throw new ErroApi(404, "Post não encontrado.");
    }

    return post;
};

const salvar = async (
    transacao: Transacao,
    postId: string,
    dados: Partial<typeof blogPosts.$inferInsert>,
): Promise<PostGravado> => {
    const [post] = await transacao.update(blogPosts).set(dados).where(eq(blogPosts.id, postId)).returning();

    return post!;
};

const garantirEnderecoLivre = async (transacao: Transacao, endereco: string, postId?: string) => {
    const [existente] = await transacao
        .select({ id: blogPosts.id })
        .from(blogPosts)
        .where(and(eq(blogPosts.endereco, endereco), postId ? ne(blogPosts.id, postId) : undefined));

    if (existente) {
        throw new ErroApi(422, "Já existe um post com esse endereço, mesmo que arquivado.");
    }
};

/** Endereço ainda não usado: acrescenta "-2", "-3"... quando ele já existe. */
export const gerarEnderecoLivre = async (transacao: Transacao, endereco: string) => {
    const existentes = new Set(
        (await transacao.select({ endereco: blogPosts.endereco }).from(blogPosts)).map((post) => post.endereco),
    );
    let livre = endereco;

    for (let i = 2; existentes.has(livre); i += 1) {
        livre = `${endereco.slice(0, 75).replace(/-$/, "")}-${i}`;
    }

    return livre;
};

const extrairConteudo = ({ titulo, descricao, resumo, blocos }: DadosPost): ConteudoPost => ({
    titulo,
    descricao,
    resumo,
    blocos,
});

export const criar = async (
    transacao: Transacao,
    dados: DadosPost,
    origem: { afirmacoes: string[]; gerado_por_ia: boolean } = { afirmacoes: [], gerado_por_ia: false },
): Promise<PostGravado> => {
    await garantirEnderecoLivre(transacao, dados.endereco);

    const [post] = await transacao
        .insert(blogPosts)
        .values({
            endereco: dados.endereco,
            natureza: dados.natureza,
            conteudo: extrairConteudo(dados),
            intervalo_revisao_meses: INTERVALOS_REVISAO[dados.natureza],
            ...origem,
        })
        .returning();

    return post!;
};

/** Muda só o texto em edição; o site continua com o publicado. */
export const editar = async (transacao: Transacao, postId: string, dados: DadosPost) => {
    const antes = await travar(transacao, postId);

    if (antes.status === StatusPost.ARQUIVADO) {
        throw new ErroApi(422, "Este post está arquivado. Traga de volta para editar.");
    }

    if (dados.endereco !== antes.endereco) {
        if (antes.publicado_em) {
            throw new ErroApi(422, "O endereço não muda depois que o post foi publicado.");
        }

        await garantirEnderecoLivre(transacao, dados.endereco, postId);
    }

    const depois = await salvar(transacao, postId, {
        endereco: dados.endereco,
        natureza: dados.natureza,
        conteudo: extrairConteudo(dados),
        ...(dados.natureza === antes.natureza ? {} : { intervalo_revisao_meses: INTERVALOS_REVISAO[dados.natureza] }),
    });

    return { antes, depois };
};

/** Troca só o texto em edição, com o que precisa ser conferido nele. */
export const definirConteudo = (transacao: Transacao, postId: string, conteudo: ConteudoPost, afirmacoes: string[]) => {
    return salvar(transacao, postId, { conteudo, afirmacoes });
};

/** Volta o texto em edição para o que está no site. */
export const descartarAlteracoes = async (transacao: Transacao, postId: string) => {
    const antes = await travar(transacao, postId);

    if (antes.status !== StatusPost.PUBLICADO || !antes.conteudo_publicado) {
        throw new ErroApi(422, "Este post não tem uma versão no site para voltar.");
    }

    return {
        antes,
        depois: await salvar(transacao, postId, { conteudo: antes.conteudo_publicado, afirmacoes: [] }),
    };
};

export const definirPrazo = async (transacao: Transacao, postId: string, revisarEm: string) => {
    const antes = await travar(transacao, postId);

    if (antes.status !== StatusPost.PUBLICADO) {
        throw new ErroApi(422, "Só o post publicado tem prazo de revisão.");
    }

    return { antes, depois: await salvar(transacao, postId, { revisar_em: revisarEm }) };
};

/** Renova o prazo a partir de hoje com o intervalo informado. */
export const renovarPrazo = async (transacao: Transacao, post: PostGravado, meses: number) => {
    return salvar(transacao, post.id, {
        intervalo_revisao_meses: meses,
        revisar_em: somarMeses(obterHoje(), meses),
    });
};

/** Caminhos que um post pode citar: as páginas do site e os posts no ar. */
export const listarCaminhos = async (transacao: Db | Transacao): Promise<Set<string>> => {
    const publicados = await listarNoAr(transacao);

    return new Set([
        ...PAGINAS_SITE.map(({ caminho }) => caminho),
        ...publicados.map(({ endereco }) => montarCaminhoPost(endereco)),
    ]);
};

const garantirConteudoPublicavel = async (transacao: Transacao, post: PostGravado) => {
    const resultado = esquemaConteudoPost.safeParse(post.conteudo);

    if (!resultado.success) {
        throw new ErroApi(422, resultado.error.issues[0]?.message ?? "O texto do post está incompleto.");
    }

    const caminhos = await listarCaminhos(transacao);
    const quebrados = listarLinks(post.conteudo.blocos).filter(
        (caminho) => !caminhos.has(caminho) || caminho === montarCaminhoPost(post.endereco),
    );

    if (quebrados.length > 0) {
        throw new ErroApi(422, `O post tem link para página que não está no site: ${quebrados.join(", ")}.`);
    }
};

/** Copia o texto em edição para o site e renova o prazo de revisão. Vale no próximo deploy da landing. */
export const publicar = async (transacao: Transacao, postId: string) => {
    const antes = await travar(transacao, postId);

    if (antes.status === StatusPost.ARQUIVADO) {
        throw new ErroApi(422, "Este post está arquivado. Traga de volta antes de publicar.");
    }

    const [{ tem_alteracoes } = { tem_alteracoes: false }] = await transacao
        .select({ tem_alteracoes: TEM_ALTERACOES })
        .from(blogPosts)
        .where(eq(blogPosts.id, postId));

    if (antes.status === StatusPost.PUBLICADO && !tem_alteracoes) {
        throw new ErroApi(422, "Este texto já está publicado. Não há alterações para publicar.");
    }

    await garantirConteudoPublicavel(transacao, antes);
    await SugestaoUtil.encerrarPendentes(transacao, postId);

    const agora = new Date();
    const depois = await salvar(transacao, postId, {
        status: StatusPost.PUBLICADO,
        conteudo_publicado: antes.conteudo,
        publicado_em: antes.publicado_em ?? agora,
        modificado_em: agora,
        revisar_em: somarMeses(obterHoje(), antes.intervalo_revisao_meses),
        afirmacoes: [],
        redirecionar_para: null,
    });

    return { antes, depois };
};

/** Lança `ErroApi` 422 quando o caminho não é uma página do site, ou um post no ar, diferente do próprio. */
const garantirDestino = async (transacao: Transacao, post: PostGravado, destino: string) => {
    const caminhos = await listarCaminhos(transacao);
    const valido =
        ehCaminhoInterno(destino) &&
        destino !== CAMINHO_INICIO &&
        destino !== montarCaminhoPost(post.endereco) &&
        caminhos.has(destino);

    if (!valido) {
        throw new ErroApi(422, "Escolha outro destino: essa página não está no site ou não serve para o post.");
    }
};

/** Tira do site. O endereço antigo leva a `destino` ou, com `null`, responde 404. */
export const arquivar = async (transacao: Transacao, postId: string, destino: string | null) => {
    const antes = await travar(transacao, postId);

    if (antes.status !== StatusPost.PUBLICADO) {
        throw new ErroApi(422, "Só o post publicado pode ser arquivado.");
    }

    if (destino) {
        await garantirDestino(transacao, antes, destino);
    } else {
        const citacoes = await listarCitacoes(transacao, antes);

        if (citacoes.length > 0) {
            const titulos = citacoes.map(({ titulo }) => `"${titulo}"`).join(", ");

            throw new ErroApi(422, `Escolha para onde mandar o endereço antigo: ${titulos} tem link para este post.`);
        }
    }

    await SugestaoUtil.encerrarPendentes(transacao, postId);
    // Quem redirecionava para este post passa a ir direto ao novo destino, sem redirecionamento em cadeia.
    await transacao
        .update(blogPosts)
        .set({ redirecionar_para: destino })
        .where(eq(blogPosts.redirecionar_para, montarCaminhoPost(antes.endereco)));

    const depois = await salvar(transacao, postId, {
        status: StatusPost.ARQUIVADO,
        revisar_em: null,
        redirecionar_para: destino,
    });

    return { antes, depois };
};

/** Volta como rascunho, com o mesmo endereço; publicar é outro passo. */
export const desarquivar = async (transacao: Transacao, postId: string) => {
    const antes = await travar(transacao, postId);

    if (antes.status !== StatusPost.ARQUIVADO) {
        throw new ErroApi(422, "Este post não está arquivado.");
    }

    const depois = await salvar(transacao, postId, {
        status: StatusPost.RASCUNHO,
        conteudo_publicado: null,
        redirecionar_para: null,
    });

    return { antes, depois };
};

/** Só o rascunho que nunca foi ao ar; o tema dele volta para a fila. */
export const excluir = async (transacao: Transacao, postId: string) => {
    const post = await travar(transacao, postId);

    if (post.publicado_em) {
        throw new ErroApi(422, "Este post já foi publicado e não pode ser excluído. Arquive.");
    }

    await transacao.update(blogTemas).set({ usado_em: null }).where(eq(blogTemas.post_id, postId));
    await transacao.delete(blogPosts).where(eq(blogPosts.id, postId));

    return post;
};

/** Rascunho da IA que ninguém publicou nem excluiu. */
export const buscarRascunhoIaPendente = async () => {
    const [post] = await db
        .select()
        .from(blogPosts)
        .where(
            and(
                eq(blogPosts.status, StatusPost.RASCUNHO),
                eq(blogPosts.gerado_por_ia, true),
                isNull(blogPosts.publicado_em),
            ),
        )
        .orderBy(asc(blogPosts.criado_em))
        .limit(1);

    return post;
};

/** Posts com o prazo vencido e sem sugestão esperando: os sensíveis primeiro, depois os mais atrasados. */
export const listarParaRevisao = async (limite: number) => {
    const comSugestao = db
        .select({ post_id: blogSugestoes.post_id })
        .from(blogSugestoes)
        .where(eq(blogSugestoes.situacao, SituacaoSugestaoPost.PENDENTE));

    return db
        .select({ id: blogPosts.id })
        .from(blogPosts)
        .where(and(condicaoAtrasado(), sql`not ${inArray(blogPosts.id, comSugestao)}`))
        .orderBy(
            sql`(${blogPosts.natureza} = ${NaturezaPost.SENSIVEL}) desc`,
            asc(blogPosts.revisar_em),
            asc(blogPosts.id),
        )
        .limit(limite);
};

/** Tudo o que a landing precisa no build. */
export const listarPublicados = async (): Promise<BlogPublicado> => {
    const registros = await db
        .select()
        .from(blogPosts)
        .where(inArray(blogPosts.status, [StatusPost.PUBLICADO, StatusPost.ARQUIVADO]))
        .orderBy(desc(blogPosts.publicado_em), asc(blogPosts.endereco));

    return {
        posts: registros.flatMap((post) => {
            if (post.status !== StatusPost.PUBLICADO || !post.conteudo_publicado || !post.publicado_em) {
                return [];
            }

            return [
                {
                    ...post.conteudo_publicado,
                    endereco: post.endereco,
                    publicado_em: extrairDiaBrasilia(post.publicado_em),
                    atualizado_em: extrairDiaBrasilia(post.modificado_em ?? post.publicado_em),
                },
            ];
        }),
        redirecionamentos: registros.flatMap((post) => {
            return post.status === StatusPost.ARQUIVADO && post.redirecionar_para
                ? [{ de: montarCaminhoPost(post.endereco), para: post.redirecionar_para }]
                : [];
        }),
    };
};
