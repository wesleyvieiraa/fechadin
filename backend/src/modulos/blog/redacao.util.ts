import {
    type BlocoPost,
    type ConteudoPost,
    esquemaConteudoPost,
    esquemaPost,
    filtrarLinks,
    gerarEndereco,
    listarTextosBloco,
    montarCaminhoPost,
    NOMES_RAMO_ATIVIDADE,
    PAGINAS_SITE,
    TarefaIa,
    TipoBlocoPost,
    TipoSugestaoPost,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { blogPosts, blogSugestoes, blogTemas } from "../../db/schema";
import type { ConteudoPostIa, SaidaIa } from "../../integracoes/ia/ia.tarefas";
import * as IaUtil from "../../integracoes/ia/ia.util";
import { provedorBusca } from "../../integracoes/search-console/search-console.fabrica";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import * as PostUtil from "./post.util";
import * as SugestaoUtil from "./sugestao.util";
import * as TemaUtil from "./tema.util";

const LIMITE_TITULO = 110;
const LIMITE_RESUMO = 200;
/** Artigos que vão inteiros na revisão, para a IA poder juntar os dois textos. */
const MAXIMO_SEMELHANTES = 3;
const USO_INTERNO = { empresa_id: null };

const cortar = (texto: string, limite: number) => {
    if (texto.length <= limite) {
        return texto;
    }

    return texto.slice(0, limite + 1).replace(/[\s,;:.-]+\S*$/, "");
};

/** Tira a marcação que o site não usa e troca o travessão (U+2013 e U+2014) por hífen. */
const limparTexto = (texto: string) => {
    return texto
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/\*\*|__/g, "")
        .trim();
};

const limparLista = (textos: string[]) => textos.map(limparTexto).filter(Boolean);

const converterBloco = (
    { tipo, texto, itens }: ConteudoPostIa["blocos"][number],
    aceitarLink: (caminho: string) => boolean,
): BlocoPost[] => {
    if (tipo === TipoBlocoPost.LISTA || tipo === TipoBlocoPost.PASSOS) {
        const limpos = limparLista(itens).map((item) => filtrarLinks(item, aceitarLink));

        return limpos.length > 0 ? [{ tipo, itens: limpos }] : [];
    }

    // Link em subtítulo quebra a hierarquia da página.
    const limpo = filtrarLinks(limparTexto(texto), tipo === TipoBlocoPost.SUBTITULO ? () => false : aceitarLink);

    return limpo ? [{ tipo, texto: limpo }] : [];
};

/** Texto da IA no formato do post, só com links que existem; não valida o tamanho. */
export const converterConteudo = (saida: ConteudoPostIa, caminhos: Set<string>): ConteudoPost => ({
    titulo: cortar(limparTexto(saida.titulo), LIMITE_TITULO),
    descricao: cortar(limparTexto(saida.descricao), LIMITE_RESUMO),
    resumo: cortar(limparTexto(saida.resumo), LIMITE_RESUMO),
    blocos: saida.blocos.flatMap((bloco) => converterBloco(bloco, (caminho) => caminhos.has(caminho))),
});

const descreverPost = ({ endereco, conteudo }: PostUtil.PostGravado) => ({
    caminho: montarCaminhoPost(endereco),
    titulo: conteudo.titulo,
    resumo: conteudo.resumo,
});

const marcar = (marca: string, dados: unknown) => `<${marca}>\n${JSON.stringify(dados, null, 1)}\n</${marca}>`;

/** Escreve o rascunho do tema e o tira da fila. Tema que já virou post é ignorado; devolve o post criado. */
export const redigir = async (temaId: string): Promise<PostUtil.PostGravado | null> => {
    const [tema] = await db.select().from(blogTemas).where(eq(blogTemas.id, temaId));

    if (!tema || tema.usado_em) {
        return null;
    }

    const [publicados, caminhos] = await Promise.all([PostUtil.listarNoAr(db), PostUtil.listarCaminhos(db)]);
    const texto = [
        marcar("tema", {
            titulo: tema.titulo,
            palavra_chave: tema.palavra_chave,
            ramo: tema.ramo && NOMES_RAMO_ATIVIDADE[tema.ramo],
            observacoes: tema.observacoes,
        }),
        marcar("posts", publicados.map(descreverPost)),
        marcar("paginas", PAGINAS_SITE),
    ].join("\n\n");

    const saida = await IaUtil.executar(TarefaIa.REDACAO_POST, { texto }, USO_INTERNO);
    const conteudo = converterConteudo(saida, caminhos);

    return db.transaction(async (transacao) => {
        const [atual] = await transacao.select().from(blogTemas).where(eq(blogTemas.id, temaId)).for("update");

        if (!atual || atual.usado_em) {
            return null;
        }

        const endereco = gerarEndereco(saida.endereco) || gerarEndereco(conteudo.titulo);
        const dados = esquemaPost.parse({
            ...conteudo,
            natureza: saida.natureza,
            endereco: await PostUtil.gerarEnderecoLivre(transacao, endereco),
        });
        const post = await PostUtil.criar(transacao, dados, {
            afirmacoes: limparLista(saida.afirmacoes),
            gerado_por_ia: true,
        });

        await TemaUtil.marcarUsado(transacao, temaId, post.id);

        return post;
    });
};

const extrairPalavras = ({ titulo, resumo }: ConteudoPost) => {
    return new Set(
        gerarEndereco(titulo)
            .split("-")
            .concat(gerarEndereco(resumo).split("-"))
            .filter((palavra) => palavra.length > 4),
    );
};

/** Os posts com mais palavras em comum no título e no resumo. */
const escolherSemelhantes = (post: PostUtil.PostGravado, outros: PostUtil.PostGravado[]) => {
    const palavras = extrairPalavras(post.conteudo);

    return outros
        .map((outro) => ({
            outro,
            comuns: [...extrairPalavras(outro.conteudo)].filter((palavra) => palavras.has(palavra)).length,
        }))
        .filter(({ comuns }) => comuns > 0)
        .sort((primeiro, segundo) => segundo.comuns - primeiro.comuns)
        .slice(0, MAXIMO_SEMELHANTES)
        .map(({ outro }) => outro.id);
};

type NovaSugestao = Pick<typeof blogSugestoes.$inferInsert, "tipo" | "conteudo" | "destino_id" | "redirecionar_para">;

const SEM_TEXTO = { conteudo: null, destino_id: null, redirecionar_para: null };

/**
 * Confere o que a IA sugeriu. Texto novo incompleto ou igual ao atual e destino de junção inválido viram "conferir",
 * que não muda nada no site; destino de arquivamento inválido fica vazio.
 */
const validarSugestao = (
    saida: SaidaIa<typeof TarefaIa.REVISAO_POST>,
    post: PostUtil.PostGravado,
    outros: PostUtil.PostGravado[],
    { caminhos, semelhantes }: { caminhos: Set<string>; semelhantes: string[] },
): NovaSugestao => {
    const { tipo, destino } = saida;
    const proprio = montarCaminhoPost(post.endereco);

    if (tipo === TipoSugestaoPost.ARQUIVAR) {
        const valido = caminhos.has(destino) && destino !== proprio && destino !== "/";

        return { ...SEM_TEXTO, tipo, redirecionar_para: valido ? destino : null };
    }

    if (tipo !== TipoSugestaoPost.ATUALIZAR && tipo !== TipoSugestaoPost.JUNTAR) {
        return { ...SEM_TEXTO, tipo };
    }

    const outro = outros.find(
        ({ id, endereco }) => montarCaminhoPost(endereco) === destino && semelhantes.includes(id),
    );
    const base = tipo === TipoSugestaoPost.JUNTAR ? outro : post;
    // O texto que absorve o outro não pode apontar para o post que vai sair, nem para si mesmo.
    const permitidos = new Set(caminhos);

    permitidos.delete(proprio);

    if (base) {
        permitidos.delete(montarCaminhoPost(base.endereco));
    }

    const conteudo = esquemaConteudoPost.safeParse(converterConteudo(saida.conteudo, permitidos));

    if (!base || !conteudo.success || JSON.stringify(conteudo.data) === JSON.stringify(base.conteudo_publicado)) {
        return { ...SEM_TEXTO, tipo: TipoSugestaoPost.CONFERIR };
    }

    return {
        ...SEM_TEXTO,
        tipo,
        conteudo: conteudo.data,
        destino_id: tipo === TipoSugestaoPost.JUNTAR ? base.id : null,
    };
};

const contemTrecho = (conteudo: ConteudoPost, trecho: string) => {
    const textos = [
        conteudo.titulo,
        conteudo.descricao,
        conteudo.resumo,
        ...conteudo.blocos.flatMap(listarTextosBloco),
    ];

    return textos.some((texto) => texto.includes(trecho));
};

/** Pede à IA a sugestão do post; ignora o que saiu do ar ou já tem sugestão esperando. Devolve se criou. */
export const revisar = async (postId: string): Promise<boolean> => {
    const publicados = await PostUtil.listarNoAr(db);
    const post = publicados.find(({ id }) => id === postId);

    if (!post?.conteudo_publicado || (await SugestaoUtil.buscarPendente(postId))) {
        return false;
    }

    const outros = publicados.filter(({ id }) => id !== postId);
    const semelhantes = escolherSemelhantes(post, outros);
    const [caminhos, acessos] = await Promise.all([
        PostUtil.listarCaminhos(db),
        provedorBusca.configurado() ? PostUtil.buscarAcessos(postId) : null,
    ]);
    const texto = [
        marcar("artigo", {
            ...post.conteudo_publicado,
            caminho: montarCaminhoPost(post.endereco),
            natureza: post.natureza,
            publicado_em: post.publicado_em,
            modificado_em: post.modificado_em,
        }),
        marcar("hoje", PostUtil.obterHoje()),
        marcar("acessos", acessos && { ...acessos, periodo: "últimos 90 dias" }),
        marcar(
            "posts",
            outros.map((outro) => ({
                ...descreverPost(outro),
                ...(semelhantes.includes(outro.id) ? { blocos: outro.conteudo_publicado?.blocos } : {}),
            })),
        ),
        marcar("paginas", PAGINAS_SITE),
    ].join("\n\n");

    const saida = await IaUtil.executar(TarefaIa.REVISAO_POST, { texto }, USO_INTERNO);
    const sugestao = validarSugestao(saida, post, outros, { caminhos, semelhantes });
    const trecho = saida.trecho.trim();
    const semMudanca = sugestao.tipo === TipoSugestaoPost.MANTER || sugestao.tipo === TipoSugestaoPost.ARQUIVAR;

    const criada = await db.transaction(async (transacao) => {
        const atual = await PostUtil.travar(transacao, postId);

        // O post mudou enquanto a IA lia: a sugestão valeria para um texto que não existe mais.
        if (atual.modificado_em?.getTime() !== post.modificado_em?.getTime() || atual.status !== post.status) {
            return false;
        }

        await transacao.insert(blogSugestoes).values({
            ...sugestao,
            post_id: postId,
            motivo: limparTexto(saida.motivo) || "A IA não explicou o motivo.",
            trecho: trecho && contemTrecho(post.conteudo_publicado!, trecho) ? trecho : "",
            afirmacoes: semMudanca ? [] : limparLista(saida.afirmacoes),
        });

        return true;
    });

    TempoRealUtil.emitirParaAdmin("blog.atualizado");

    return criada;
};

export const buscarTitulo = async (postId: string) => {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, postId));

    return post?.conteudo.titulo ?? "Post";
};
