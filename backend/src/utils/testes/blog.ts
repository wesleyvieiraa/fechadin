import type { ConteudoPost, DadosPost } from "@fechadin/shared";

import { db } from "../../db/conexao";
import { iaModelos, iaPrompts, iaTarefas } from "../../db/schema";
import * as PostUtil from "../../modulos/blog/post.util";

export const CONTEUDO: ConteudoPost = {
    titulo: "Como cobrar por pintura de parede",
    descricao: "Veja como cobrar por pintura de parede com exemplo de conta por metro quadrado.",
    resumo: "O preço por metro quadrado, com exemplo de conta.",
    blocos: [
        { tipo: "paragrafo", texto: "Meça a parede e veja o [preço por hora](/precos/) antes de responder." },
        { tipo: "subtitulo", texto: "Conta por metro" },
        { tipo: "lista", itens: ["Tinta", "Mão de obra"] },
    ],
};

export const POST: DadosPost = { ...CONTEUDO, endereco: "como-cobrar-pintura", natureza: "duradouro" };

/** Cria e publica um post direto no banco. */
export const publicarPost = async (dados: Partial<DadosPost> = {}) => {
    return db.transaction(async (transacao) => {
        const post = await PostUtil.criar(transacao, { ...POST, ...dados });

        return (await PostUtil.publicar(transacao, post.id)).depois;
    });
};

/** Configuração mínima das tarefas do blog, com um modelo só. */
export const configurarIaBlog = async () => {
    const [modelo] = await db
        .insert(iaModelos)
        .values({
            provedor: "anthropic",
            modelo: "modelo-de-teste",
            precos: { entrada: 1, saida: 1, cache: 1, escrita_cache: 1, minuto: 0 },
        })
        .returning();

    for (const tarefa of ["redacao_post", "revisao_post"] as const) {
        await db.insert(iaPrompts).values({ tarefa, versao: 1, texto: "Instruções." });
        await db.insert(iaTarefas).values({
            tarefa,
            modelo_primario_id: modelo!.id,
            maximo_tokens: 1000,
            tempo_limite_ms: 1000,
            prompt_versao: 1,
        });
    }
};
