import { type EventoOrcamento } from "@fechadin/shared";
import { and, asc, eq } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { orcamentoEventos, orcamentos } from "../../db/schema";

type NovoEvento = Omit<typeof orcamentoEventos.$inferInsert, "id" | "criado_em" | "atualizado_em">;

/** Insere o evento e devolve o id; chame na transação que muda o status. */
export const registrar = async (transacao: Transacao, evento: NovoEvento): Promise<string> => {
    const [registrado] = await transacao.insert(orcamentoEventos).values(evento).returning({ id: orcamentoEventos.id });

    return registrado!.id;
};

/** Eventos do orçamento, sem IP nem navegador, do mais antigo para o mais novo. */
export const listar = async (empresaId: string, orcamentoId: string): Promise<EventoOrcamento[]> => {
    const eventos = await db
        .select({
            id: orcamentoEventos.id,
            tipo: orcamentoEventos.tipo,
            nome: orcamentoEventos.nome,
            mensagem: orcamentoEventos.mensagem,
            criado_em: orcamentoEventos.criado_em,
        })
        .from(orcamentoEventos)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoEventos.orcamento_id))
        .where(and(eq(orcamentoEventos.orcamento_id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))
        .orderBy(asc(orcamentoEventos.criado_em), asc(orcamentoEventos.id));

    return eventos.map((evento) => ({ ...evento, criado_em: evento.criado_em.toISOString() }));
};
