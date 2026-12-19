import type { ConteudoOrcamento } from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { db, type Db, type Transacao } from "../../db/conexao";
import { orcamentoArquivos, orcamentoVersoes } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";

/** Chave da foto de cada item, na ordem dos itens; `null` no que não tem. */
export type ImagensItens = (string | null)[];

export const inserir = async (transacao: Transacao, orcamentoVersaoId: string, imagens: ImagensItens) => {
    const arquivos = imagens.flatMap((chave, i) =>
        chave ? [{ orcamento_versao_id: orcamentoVersaoId, item_posicao: i, chave }] : [],
    );

    if (arquivos.length > 0) {
        await transacao.insert(orcamentoArquivos).values(arquivos);
    }
};

type VersaoAnterior = { orcamento_id: string; versao: number; itens: ConteudoOrcamento["itens"] };

/** Fotos da versão informada para os `itens` novos, casadas pela descrição. */
export const herdar = async (
    transacao: Db | Transacao,
    { orcamento_id, versao, itens }: VersaoAnterior,
): Promise<ImagensItens> => {
    const arquivos = await transacao
        .select({
            chave: orcamentoArquivos.chave,
            item_posicao: orcamentoArquivos.item_posicao,
            conteudo: orcamentoVersoes.conteudo,
        })
        .from(orcamentoArquivos)
        .innerJoin(orcamentoVersoes, eq(orcamentoVersoes.id, orcamentoArquivos.orcamento_versao_id))
        .where(and(eq(orcamentoVersoes.orcamento_id, orcamento_id), eq(orcamentoVersoes.numero, versao)));
    const chaves = new Map(
        arquivos.map(({ chave, item_posicao, conteudo }) => [conteudo.itens[item_posicao]?.descricao, chave]),
    );

    return itens.map(({ descricao }) => chaves.get(descricao) ?? null);
};

/** Fotos da versão como `data:`, pela posição do item. */
export const carregar = async (orcamentoVersaoId: string): Promise<Record<number, string>> => {
    const arquivos = await db
        .select({ chave: orcamentoArquivos.chave, item_posicao: orcamentoArquivos.item_posicao })
        .from(orcamentoArquivos)
        .where(eq(orcamentoArquivos.orcamento_versao_id, orcamentoVersaoId));
    const imagens = await Promise.all(
        arquivos.map(async ({ chave, item_posicao }) => {
            const conteudo = await ArmazenamentoUtil.ler(chave);

            return [item_posicao, `data:image/jpeg;base64,${conteudo.toString("base64")}`] as const;
        }),
    );

    return Object.fromEntries(imagens);
};
