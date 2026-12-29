import type { ConteudoOrcamento, CostumePagamento } from "@fechadin/shared";
import { and, desc, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { orcamentos, orcamentoVersoes } from "../../db/schema";

const ORCAMENTOS_CONSIDERADOS = 10;

/** Sem o link, as condições dele viram só o texto, numa linha e no tamanho que o campo aceita. */
const tirarLink = (condicao: CostumePagamento): CostumePagamento => ({
    ...condicao,
    pagamento: condicao.pagamento.replace(/\s*\n\s*/g, "; ").slice(0, 200),
    cobranca: null,
});

const extrair = ({ pagamento, parcelamento, cobranca }: ConteudoOrcamento): CostumePagamento => ({
    pagamento,
    parcelas: parcelamento?.parcelas ?? null,
    acrescimo_percentual: parcelamento?.acrescimo_percentual ?? null,
    cobranca: cobranca ?? null,
});

/** A mais repetida da lista, que vem da mais nova para a mais antiga; no empate, vale a mais recente. */
export const escolher = (condicoes: CostumePagamento[]): CostumePagamento | null => {
    const grupos = new Map<string, { condicao: CostumePagamento; vezes: number }>();

    for (const condicao of condicoes) {
        const { pagamento, parcelas, acrescimo_percentual, cobranca } = condicao;
        const chave = JSON.stringify([
            pagamento.trim().toLowerCase(),
            parcelas,
            acrescimo_percentual,
            cobranca && [
                cobranca.etapas.map(({ tipo, valor }) => [tipo, valor]),
                [...cobranca.metodos].sort(),
                cobranca.parcelas,
                cobranca.taxa_por,
            ],
        ]);
        const grupo = grupos.get(chave);

        grupos.set(chave, { condicao: grupo?.condicao ?? condicao, vezes: (grupo?.vezes ?? 0) + 1 });
    }

    return [...grupos.values()].sort((primeiro, segundo) => segundo.vezes - primeiro.vezes)[0]?.condicao ?? null;
};

/** Condição mais frequente nos últimos orçamentos da empresa; `null` quando ela ainda não fez nenhum. */
export const buscar = async (empresaId: string, podeCobrar: boolean): Promise<CostumePagamento | null> => {
    const ultimos = await db
        .select({ conteudo: orcamentoVersoes.conteudo })
        .from(orcamentos)
        .innerJoin(
            orcamentoVersoes,
            and(eq(orcamentoVersoes.orcamento_id, orcamentos.id), eq(orcamentoVersoes.numero, orcamentos.versao_atual)),
        )
        .where(eq(orcamentos.empresa_id, empresaId))
        .orderBy(desc(orcamentos.numero))
        .limit(ORCAMENTOS_CONSIDERADOS);

    const costume = escolher(ultimos.map(({ conteudo }) => extrair(conteudo)));

    return costume && (podeCobrar ? costume : tirarLink(costume));
};
