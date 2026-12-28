import { type SQL, sql } from "drizzle-orm";

import { logger } from "../../config/logger";
import { db } from "../../db/conexao";
import { DIMENSOES_EMBEDDING } from "../../db/schema";
import * as IaUtil from "../../integracoes/ia/ia.util";
import * as NomeItemUtil from "./nome-item.util";

/** Constante do RRF: a pontuação de cada busca é 1 / (60 + posição). */
const CONSTANTE_RRF = 60;
const SEMELHANCA_MINIMA = 0.25;
const SIGNIFICADO_MINIMO = 0.35;
const MAXIMO_CANDIDATOS = 8;
/** Depois disto, a pontuação do orçamento antigo cai para cerca de 70% da de um de hoje. */
const DIAS_MEIO_PESO = 365;

export type ItemBuscado = { descricao: string; unidade: string };

export type CandidatoPreco = {
    nome: string;
    descricao: string;
    unidade: string;
    preco_centavos: number;
    /** Última alteração no catálogo ou emissão do orçamento. */
    data: Date;
    pontos: number;
} & ({ origem: "catalogo"; catalogo_item_id: string } | { origem: "orcamento"; numero: number });

type LinhaBusca = {
    catalogo_item_id: string | null;
    numero: number | null;
    nome: string;
    descricao: string;
    unidade: string;
    preco_centavos: string;
    data: string;
    pontos: number;
};

type Vetor = { valores: number[]; modelo: string };

/** Uma linha por item de catálogo e uma por descrição e unidade do histórico, com o preço mais novo. */
const montarFontes = (empresaId: string): SQL => sql`
    select id as catalogo_item_id, null::integer as numero, nome, descricao, unidade, preco_centavos,
        atualizado_em as data, nome_normalizado, busca, embedding, embedding_modelo
    from catalogo_itens
    where empresa_id = ${empresaId}
    union all
    (
        select distinct on (descricao_normalizada, unidade_normalizada)
            null::uuid, numero_orcamento, descricao, '', unidade, valor_unitario_centavos,
            emitido_em, descricao_normalizada, busca, embedding, embedding_modelo
        from orcamento_itens_indice
        where empresa_id = ${empresaId} and valor_unitario_centavos > 0
        order by descricao_normalizada, unidade_normalizada, emitido_em desc, id desc
    )`;

/** Junta as buscas por palavra, por grafia parecida e por significado; sem vetor, só as duas primeiras. */
const buscarItem = async (empresaId: string, descricao: string, vetor: Vetor | null): Promise<CandidatoPreco[]> => {
    const termo = NomeItemUtil.normalizarNome(descricao);
    const significado = vetor
        ? sql`case when embedding_modelo = ${vetor.modelo}
            then 1 - (embedding <=> ${JSON.stringify(vetor.valores)}::vector) else 0 end`
        : sql`0`;
    const linhas = await db.execute<LinhaBusca>(sql`
        with fontes as (${montarFontes(empresaId)}),
        notas as (
            select *,
                ts_rank(busca, replace(plainto_tsquery('portuguese', ${termo})::text, '&', '|')::tsquery) as palavras,
                greatest(
                    similarity(nome_normalizado, ${termo}),
                    word_similarity(${termo}, nome_normalizado),
                    word_similarity(nome_normalizado, ${termo})
                ) as grafia,
                ${significado} as significado
            from fontes
        ),
        posicoes as (
            select *,
                rank() over (order by palavras desc) as posicao_palavras,
                rank() over (order by grafia desc) as posicao_grafia,
                rank() over (order by significado desc) as posicao_significado
            from notas
        ),
        somas as (
            select *,
                case when palavras > 0 then 1.0 / (${CONSTANTE_RRF}::int + posicao_palavras) else 0 end
                + case when grafia >= ${SEMELHANCA_MINIMA}::float
                    then 1.0 / (${CONSTANTE_RRF}::int + posicao_grafia) else 0 end
                + case when significado >= ${SIGNIFICADO_MINIMO}::float
                    then 1.0 / (${CONSTANTE_RRF}::int + posicao_significado) else 0 end as soma
            from posicoes
        )
        select catalogo_item_id, numero, nome, descricao, unidade, preco_centavos, data,
            (soma * case when numero is null then 1
                else 0.5 + 0.5 * exp(-greatest(0, extract(epoch from now() - data)) / 86400 / ${DIAS_MEIO_PESO}::int)
            end)::float as pontos
        from somas
        where soma > 0
        order by pontos desc, data desc
        limit ${MAXIMO_CANDIDATOS * 2}`);
    const candidatos = linhas.map(({ catalogo_item_id, numero, preco_centavos, data, ...linha }): CandidatoPreco => {
        const comum = { ...linha, preco_centavos: Number(preco_centavos), data: new Date(data) };

        return catalogo_item_id
            ? { ...comum, origem: "catalogo", catalogo_item_id }
            : { ...comum, origem: "orcamento", numero: numero! };
    });
    const chavesCatalogo = new Set(
        candidatos
            .filter(({ origem }) => origem === "catalogo")
            .map(({ nome, unidade }) => NomeItemUtil.montarChave(nome, unidade)),
    );

    return candidatos
        .filter(({ origem, nome, unidade }) => {
            return origem === "catalogo" || !chavesCatalogo.has(NomeItemUtil.montarChave(nome, unidade));
        })
        .slice(0, MAXIMO_CANDIDATOS);
};

const gerarVetores = async (empresaId: string, descricoes: string[]): Promise<(Vetor | null)[]> => {
    try {
        const { vetores, modelo } = await IaUtil.gerarEmbeddings(descricoes, DIMENSOES_EMBEDDING, {
            empresa_id: empresaId,
        });

        return vetores.map((valores) => ({ valores, modelo }));
    } catch (erro) {
        logger.warn({ empresa_id: empresaId, erro: (erro as Error).message }, "busca de preço sem embedding");

        return descricoes.map(() => null);
    }
};

/** Evita gastar com IA para quem ainda não tem onde procurar. */
const temPrecos = async (empresaId: string): Promise<boolean> => {
    const [linha] = await db.execute<{ existe: boolean }>(sql`
        select exists(select 1 from catalogo_itens where empresa_id = ${empresaId})
            or exists(select 1 from orcamento_itens_indice where empresa_id = ${empresaId}) as existe`);

    return linha?.existe ?? false;
};

/**
 * Preços do catálogo e dos orçamentos enviados que podem ser de cada item, na ordem dos itens e do mais provável
 * para o menos. Só olha os dados da empresa. Os de unidade incompatível ficam de fora.
 */
export const buscar = async (empresaId: string, itens: ItemBuscado[]): Promise<CandidatoPreco[][]> => {
    if (itens.length === 0 || !(await temPrecos(empresaId))) {
        return itens.map(() => []);
    }

    const vetores = await gerarVetores(
        empresaId,
        itens.map(({ descricao }) => descricao),
    );

    return Promise.all(
        itens.map(async ({ descricao, unidade }, i) => {
            const candidatos = await buscarItem(empresaId, descricao, vetores[i] ?? null);

            return candidatos.filter((candidato) => {
                return NomeItemUtil.compararUnidades(unidade, candidato.unidade) !== "diferente";
            });
        }),
    );
};
