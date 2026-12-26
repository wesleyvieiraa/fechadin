import { AutorAtendimento, type MensagemAtendimento } from "@fechadin/shared";
import { asc, eq, inArray, max, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { administradores, atendimentoAnexos, atendimentoMensagens, usuarios } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";

type NovaMensagem = Pick<
    typeof atendimentoMensagens.$inferInsert,
    "atendimento_id" | "autor" | "texto" | "usuario_id" | "administrador_id"
>;

/** Grava a mensagem e os anexos já guardados no armazenamento; devolve o id. */
export const inserir = async (transacao: Transacao, dados: NovaMensagem, chaves: string[] = []): Promise<string> => {
    const [mensagem] = await transacao
        .insert(atendimentoMensagens)
        .values(dados)
        .returning({ id: atendimentoMensagens.id });

    if (chaves.length > 0) {
        await transacao.insert(atendimentoAnexos).values(chaves.map((chave) => ({ mensagem_id: mensagem!.id, chave })));
    }

    return mensagem!.id;
};

/** Conversa inteira, da mensagem mais antiga para a mais nova. */
export const listar = async (
    atendimentoId: string,
    { comNomeSuporte }: { comNomeSuporte: boolean },
): Promise<MensagemAtendimento[]> => {
    const mensagens = await db
        .select({
            id: atendimentoMensagens.id,
            autor: atendimentoMensagens.autor,
            usuario_nome: usuarios.nome,
            administrador_nome: administradores.nome,
            texto: atendimentoMensagens.texto,
            criado_em: atendimentoMensagens.criado_em,
        })
        .from(atendimentoMensagens)
        .leftJoin(usuarios, eq(usuarios.id, atendimentoMensagens.usuario_id))
        .leftJoin(administradores, eq(administradores.id, atendimentoMensagens.administrador_id))
        .where(eq(atendimentoMensagens.atendimento_id, atendimentoId))
        .orderBy(asc(atendimentoMensagens.criado_em), asc(atendimentoMensagens.id));
    const anexos = await db
        .select()
        .from(atendimentoAnexos)
        .where(
            inArray(
                atendimentoAnexos.mensagem_id,
                mensagens.map(({ id }) => id),
            ),
        )
        .orderBy(asc(atendimentoAnexos.id));
    const assinados = await Promise.all(
        anexos.map(async ({ id, mensagem_id, chave }) => ({
            id,
            mensagem_id,
            url: await ArmazenamentoUtil.assinarUrl(chave),
        })),
    );

    return mensagens.map(({ usuario_nome, administrador_nome, criado_em, ...mensagem }) => ({
        ...mensagem,
        autor_nome:
            mensagem.autor === AutorAtendimento.CLIENTE ? usuario_nome : comNomeSuporte ? administrador_nome : null,
        anexos: assinados.filter(({ mensagem_id }) => mensagem_id === mensagem.id).map(({ id, url }) => ({ id, url })),
        criado_em: criado_em.toISOString(),
    }));
};

const maiorDataDo = (autor: AutorAtendimento) => {
    return sql<Date | null>`max(${atendimentoMensagens.criado_em}) filter (where ${atendimentoMensagens.autor} = ${autor})`.mapWith(
        atendimentoMensagens.criado_em,
    );
};

/** Subconsulta com as datas da última mensagem de cada atendimento, no total e por lado. */
export const montarDatas = () => {
    return db
        .select({
            atendimento_id: atendimentoMensagens.atendimento_id,
            ultima_em: max(atendimentoMensagens.criado_em).as("ultima_em"),
            ultima_cliente_em: maiorDataDo(AutorAtendimento.CLIENTE).as("ultima_cliente_em"),
            ultima_suporte_em: maiorDataDo(AutorAtendimento.SUPORTE).as("ultima_suporte_em"),
        })
        .from(atendimentoMensagens)
        .groupBy(atendimentoMensagens.atendimento_id)
        .as("datas");
};
