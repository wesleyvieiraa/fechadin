import type { ConteudoOrcamento, VersaoOrcamento } from "@fechadin/shared";
import { and, asc, eq, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { orcamentos, orcamentoVersoes } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { gerarToken } from "../../utils/seguranca";
import * as OrcamentoConteudoUtil from "./orcamento-conteudo.util";

/** Insere a versão com hash e link próprios e devolve o id. */
export const inserir = async (
    transacao: Transacao,
    orcamentoId: string,
    conteudo: ConteudoOrcamento,
): Promise<string> => {
    const [versao] = await transacao
        .insert(orcamentoVersoes)
        .values({
            orcamento_id: orcamentoId,
            numero: conteudo.versao,
            conteudo,
            hash: OrcamentoConteudoUtil.calcularHash(conteudo),
            token: gerarToken(),
        })
        .returning({ id: orcamentoVersoes.id });

    return versao!.id;
};

/** Conteúdo de uma versão que já se sabe existir. */
export const buscarConteudo = async (
    transacao: Transacao,
    orcamentoId: string,
    numero: number,
): Promise<ConteudoOrcamento> => {
    const [versao] = await transacao
        .select({ conteudo: orcamentoVersoes.conteudo })
        .from(orcamentoVersoes)
        .where(and(eq(orcamentoVersoes.orcamento_id, orcamentoId), eq(orcamentoVersoes.numero, numero)));

    return versao!.conteudo;
};

/** Versões do orçamento, da primeira para a atual. */
export const listar = async (empresaId: string, orcamentoId: string): Promise<VersaoOrcamento[]> => {
    const versoes = await db
        .select({
            numero: orcamentoVersoes.numero,
            total_centavos: sql`${orcamentoVersoes.conteudo} ->> 'total_centavos'`.mapWith(Number),
            pdf_chave: orcamentoVersoes.pdf_chave,
            criado_em: orcamentoVersoes.criado_em,
        })
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(and(eq(orcamentoVersoes.orcamento_id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))
        .orderBy(asc(orcamentoVersoes.numero));

    return Promise.all(
        versoes.map(async ({ pdf_chave, criado_em, ...versao }) => ({
            ...versao,
            pdf_url: pdf_chave && (await ArmazenamentoUtil.assinarUrl(pdf_chave)),
            criado_em: criado_em.toISOString(),
        })),
    );
};
