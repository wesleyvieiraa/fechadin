import { randomUUID } from "node:crypto";

import { DirecaoMensagem, StatusMidia } from "@fechadin/shared";
import { and, asc, count, eq, gt, inArray, isNull } from "drizzle-orm";

import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { mensagens, midias } from "../../db/schema";

/** Passa do tempo da maior montagem possível, com todos os modelos respondendo no limite. */
const VALIDADE_TRAVA_MS = 15 * 60 * 1000;

const SCRIPT_LIBERAR = 'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) end return 0';

const semResposta = (conversaId: string) => {
    return and(
        eq(mensagens.conversa_id, conversaId),
        eq(mensagens.direcao, DirecaoMensagem.ENTRADA),
        isNull(mensagens.processada_em),
    );
};

/** Mensagens recebidas que ainda não tiveram resposta, com tudo o que foi lido das mídias. */
export const listarPendentes = async (conversaId: string) => {
    const pendentes = await db
        .select()
        .from(mensagens)
        .where(semResposta(conversaId))
        .orderBy(asc(mensagens.criado_em), asc(mensagens.id));
    const ids = pendentes.map(({ id }) => id);
    const arquivos =
        ids.length > 0
            ? await db.select().from(midias).where(inArray(midias.mensagem_id, ids)).orderBy(asc(midias.id))
            : [];

    return pendentes.map((mensagem) => ({
        ...mensagem,
        midias: arquivos.filter(({ mensagem_id }) => mensagem_id === mensagem.id),
    }));
};

export type MensagemPendente = Awaited<ReturnType<typeof listarPendentes>>[number];

/** `encerrada`: já respondida ou substituída por uma mensagem mais nova, que cuida da resposta. */
export type SituacaoMensagem = {
    situacao: "pronta" | "lendo_midias" | "encerrada";
    conversa_id: string | null;
};

/** Diz se já dá para responder a partir desta mensagem. `imediata` dispensa conferir se chegou outra depois. */
export const avaliar = async (mensagemId: string, imediata: boolean): Promise<SituacaoMensagem> => {
    const [mensagem] = await db.select().from(mensagens).where(eq(mensagens.id, mensagemId));

    if (!mensagem || mensagem.processada_em) {
        return { situacao: "encerrada", conversa_id: null };
    }

    const { conversa_id } = mensagem;
    const [posteriores] = await db
        .select({ total: count() })
        .from(mensagens)
        .where(and(semResposta(conversa_id), gt(mensagens.id, mensagem.id)));

    if (!imediata && posteriores!.total > 0) {
        return { situacao: "encerrada", conversa_id };
    }

    const [lendo] = await db
        .select({ total: count() })
        .from(midias)
        .innerJoin(mensagens, eq(mensagens.id, midias.mensagem_id))
        .where(and(semResposta(conversa_id), eq(midias.status, StatusMidia.PENDENTE)));

    return { situacao: lendo!.total > 0 ? "lendo_midias" : "pronta", conversa_id };
};

/** Roda `acao` com a conversa só para ela; devolve `false`, sem rodar, quando outro processo está nela. */
export const comExclusividade = async (conversaId: string, acao: () => Promise<void>): Promise<boolean> => {
    const chave = `conversa:trava:${conversaId}`;
    const dono = randomUUID();

    if ((await redis.set(chave, dono, "PX", VALIDADE_TRAVA_MS, "NX")) !== "OK") {
        return false;
    }

    try {
        await acao();
    } finally {
        await redis.eval(SCRIPT_LIBERAR, 1, chave, dono);
    }

    return true;
};
