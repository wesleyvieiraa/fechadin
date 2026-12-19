import { ChaveFuncionalidade, type DadosPlano, LimiteFuncionalidade } from "@fechadin/shared";
import { desc, eq, inArray } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { funcionalidades, planoFuncionalidades, planoVersoes } from "../../db/schema";

type CondicoesVersao = Pick<DadosPlano, "preco_centavos" | LimiteFuncionalidade | "funcionalidades">;

const CHAVES_MODULO = Object.values(ChaveFuncionalidade);
const CHAVES_LIMITE = Object.values(LimiteFuncionalidade);

/** Compara preço, cotas e módulos; a ordem dos módulos não importa. */
export const saoIguais = (primeira: CondicoesVersao, segunda: CondicoesVersao): boolean => {
    return (
        primeira.preco_centavos === segunda.preco_centavos &&
        CHAVES_LIMITE.every((chave) => primeira[chave] === segunda[chave]) &&
        CHAVES_MODULO.every(
            (chave) => primeira.funcionalidades.includes(chave) === segunda.funcionalidades.includes(chave),
        )
    );
};

/** Insere a versão com as cotas e os módulos. */
export const criar = async (transacao: Transacao, planoId: string, numero: number, condicoes: CondicoesVersao) => {
    const [versao] = await transacao
        .insert(planoVersoes)
        .values({ plano_id: planoId, numero, preco_centavos: condicoes.preco_centavos })
        .returning({ id: planoVersoes.id });

    const limites = CHAVES_LIMITE.filter((chave) => condicoes[chave] !== null);
    const chaves = [...new Set([...condicoes.funcionalidades, ...limites])];
    const cadastradas = await transacao
        .select({ id: funcionalidades.id, chave: funcionalidades.chave })
        .from(funcionalidades)
        .where(inArray(funcionalidades.chave, chaves));

    if (cadastradas.length !== chaves.length) {
        throw new Error("Funcionalidades não cadastradas no banco. Rode o db:seed.");
    }

    await transacao.insert(planoFuncionalidades).values(
        cadastradas.map(({ id, chave }) => ({
            plano_versao_id: versao!.id,
            funcionalidade_id: id,
            limite: limites.includes(chave as LimiteFuncionalidade) ? condicoes[chave as LimiteFuncionalidade] : null,
        })),
    );
};

/** Cotas e módulos de cada versão, indexados pelo id da versão. */
export const buscarCondicoes = async (transacao: Db | Transacao, versaoIds: string[]) => {
    const linhas = await transacao
        .select({
            plano_versao_id: planoFuncionalidades.plano_versao_id,
            chave: funcionalidades.chave,
            limite: planoFuncionalidades.limite,
        })
        .from(planoFuncionalidades)
        .innerJoin(funcionalidades, eq(funcionalidades.id, planoFuncionalidades.funcionalidade_id))
        .where(inArray(planoFuncionalidades.plano_versao_id, versaoIds));

    return new Map(
        versaoIds.map((versaoId) => {
            const linhasVersao = linhas.filter((linha) => linha.plano_versao_id === versaoId);
            const buscarLimite = (chave: LimiteFuncionalidade) =>
                linhasVersao.find((linha) => linha.chave === chave)?.limite ?? null;

            return [
                versaoId,
                {
                    orcamentos_por_dia: buscarLimite(LimiteFuncionalidade.ORCAMENTOS_POR_DIA),
                    orcamentos_por_mes: buscarLimite(LimiteFuncionalidade.ORCAMENTOS_POR_MES),
                    funcionalidades: CHAVES_MODULO.filter((chave) =>
                        linhasVersao.some((linha) => linha.chave === chave),
                    ),
                },
            ];
        }),
    );
};

/** Versões do plano, da mais nova para a mais antiga. */
export const listar = async (transacao: Db | Transacao, planoId: string) => {
    const versoes = await transacao
        .select({
            id: planoVersoes.id,
            numero: planoVersoes.numero,
            preco_centavos: planoVersoes.preco_centavos,
            criado_em: planoVersoes.criado_em,
        })
        .from(planoVersoes)
        .where(eq(planoVersoes.plano_id, planoId))
        .orderBy(desc(planoVersoes.numero));
    const condicoes = await buscarCondicoes(
        transacao,
        versoes.map((versao) => versao.id),
    );

    return versoes.map((versao) => ({ ...versao, ...condicoes.get(versao.id)! }));
};
