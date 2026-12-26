import { montarCaminhoPost, somarDias, type TermosBusca } from "@fechadin/shared";
import { desc, max, sql } from "drizzle-orm";

import { db } from "../../db/conexao";
import { blogAcessos, blogPosts, termosBusca } from "../../db/schema";
import type { AcessoPagina } from "../../integracoes/search-console/search-console";
import { provedorBusca } from "../../integracoes/search-console/search-console.fabrica";
import * as PostUtil from "./post.util";

const DIAS_PRIMEIRA_LEITURA = 90;
/** O Google ainda ajusta os números dos últimos dias. */
const DIAS_RELEITURA = 10;
const DIAS_TERMOS = 28;
const LINHAS_POR_INSERCAO = 1_000;

const contarAcessos = async () => {
    const [linha] = await db.select({ id: blogAcessos.id }).from(blogAcessos).limit(1);

    return Boolean(linha);
};

type LinhaAcesso = { post_id: string; dia: string; cliques: number; impressoes: number; posicao: number };

/** Junta por post e dia o que o Google separa por variação do endereço (com e sem www). */
const agrupar = (paginas: AcessoPagina[], posts: Map<string, string>): LinhaAcesso[] => {
    const linhas = new Map<string, LinhaAcesso>();

    for (const { caminho, dia, cliques, impressoes, posicao } of paginas) {
        const postId = posts.get(caminho.endsWith("/") ? caminho : `${caminho}/`);

        if (!postId) {
            continue;
        }

        const chave = `${postId}:${dia}`;
        const atual = linhas.get(chave);
        const total = (atual?.impressoes ?? 0) + impressoes;
        const pesoAtual = (atual?.posicao ?? 0) * (atual?.impressoes ?? 0);

        linhas.set(chave, {
            post_id: postId,
            dia,
            cliques: (atual?.cliques ?? 0) + cliques,
            impressoes: total,
            posicao: total === 0 ? posicao : (pesoAtual + posicao * impressoes) / total,
        });
    }

    return [...linhas.values()];
};

const gravarAcessos = async (linhas: LinhaAcesso[]) => {
    for (let i = 0; i < linhas.length; i += LINHAS_POR_INSERCAO) {
        await db
            .insert(blogAcessos)
            .values(linhas.slice(i, i + LINHAS_POR_INSERCAO))
            .onConflictDoUpdate({
                target: [blogAcessos.post_id, blogAcessos.dia],
                set: {
                    cliques: sql`excluded.cliques`,
                    impressoes: sql`excluded.impressoes`,
                    posicao: sql`excluded.posicao`,
                    atualizado_em: new Date(),
                },
            });
    }
};

/** Lê o Search Console e regrava os acessos dos posts e os termos do site; sem configuração, não faz nada. */
export const sincronizar = async () => {
    if (!provedorBusca.configurado()) {
        return;
    }

    const hoje = PostUtil.obterHoje();
    const dias = (await contarAcessos()) ? DIAS_RELEITURA : DIAS_PRIMEIRA_LEITURA;
    const [paginas, termos, posts] = await Promise.all([
        provedorBusca.buscarPaginas({ inicio: somarDias(hoje, -dias), fim: hoje }, "/blog/"),
        provedorBusca.buscarTermos({ inicio: somarDias(hoje, -DIAS_TERMOS), fim: hoje }),
        db.select({ id: blogPosts.id, endereco: blogPosts.endereco }).from(blogPosts),
    ]);

    await gravarAcessos(agrupar(paginas, new Map(posts.map(({ id, endereco }) => [montarCaminhoPost(endereco), id]))));

    await db.transaction(async (transacao) => {
        await transacao.delete(termosBusca);

        if (termos.length > 0) {
            await transacao.insert(termosBusca).values(termos).onConflictDoNothing();
        }
    });
};

export const listarTermos = async (): Promise<TermosBusca> => {
    const [termos, [leitura]] = await Promise.all([
        db
            .select({
                termo: termosBusca.termo,
                cliques: termosBusca.cliques,
                impressoes: termosBusca.impressoes,
                posicao: termosBusca.posicao,
            })
            .from(termosBusca)
            .orderBy(desc(termosBusca.impressoes), desc(termosBusca.cliques), termosBusca.termo),
        db.select({ sincronizado_em: max(termosBusca.criado_em) }).from(termosBusca),
    ]);

    return { termos, sincronizado_em: leitura?.sincronizado_em?.toISOString() ?? null };
};
