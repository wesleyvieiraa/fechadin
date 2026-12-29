import {
    ChaveFuncionalidade,
    type DadosOrcamento,
    estaFechado,
    estaVencido,
    extrairNumeroOrcamento,
    type FiltrosOrcamentos,
    type ListaOrcamentos,
    type Orcamento,
    SituacaoOrcamento,
    STATUS_POR_SITUACAO,
    StatusOrcamento,
    TipoEventoOrcamento,
} from "@fechadin/shared";
import { and, asc, count, desc, eq, inArray, lt, max, or, type SQL, sql, sum } from "drizzle-orm";

import { env } from "../../config/env";
import { db, type Transacao } from "../../db/conexao";
import { empresas, orcamentos, orcamentoVersoes } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as ClienteVinculoUtil from "../clientes/cliente-vinculo.util";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as CobrancaUtil from "../recebimentos/cobranca.util";
import * as OrcamentoArquivoUtil from "./orcamento-arquivo.util";
import * as OrcamentoConteudoUtil from "./orcamento-conteudo.util";
import * as OrcamentoEventoUtil from "./orcamento-evento.util";
import * as OrcamentoVersaoUtil from "./orcamento-versao.util";

/**
 * Cria o orçamento com a versão 1 e devolve os ids. A linha da empresa fica travada até o fim da
 * transação, para dois pedidos ao mesmo tempo não repetirem o número nem passarem da cota.
 * `imagens` tem a chave da foto de cada item, na mesma ordem.
 */
export const criar = async (
    transacao: Transacao,
    empresaId: string,
    dados: DadosOrcamento,
    imagens: OrcamentoArquivoUtil.ImagensItens = [],
) => {
    const [empresa] = await transacao.select().from(empresas).where(eq(empresas.id, empresaId)).for("update");

    if (!empresa) {
        throw new Error("Empresa do orçamento não encontrada.");
    }

    await FuncionalidadeUtil.consumirCota(transacao, empresaId);

    const [ultimo] = await transacao
        .select({ numero: max(orcamentos.numero) })
        .from(orcamentos)
        .where(eq(orcamentos.empresa_id, empresaId));
    const conteudo = OrcamentoConteudoUtil.montar(empresa, dados, {
        numero: (ultimo?.numero ?? 0) + 1,
        versao: 1,
        emissao: new Date(),
    });

    const [orcamento] = await transacao
        .insert(orcamentos)
        .values({
            empresa_id: empresaId,
            cliente_id: await ClienteVinculoUtil.vincular(transacao, empresaId, conteudo.cliente),
            numero: conteudo.numero,
            status: StatusOrcamento.GERADO,
            versao_atual: conteudo.versao,
            total_centavos: conteudo.total_centavos,
            valido_ate: new Date(conteudo.valido_ate),
        })
        .returning({ id: orcamentos.id });
    const orcamentoVersaoId = await OrcamentoVersaoUtil.inserir(transacao, orcamento!.id, conteudo);

    await OrcamentoArquivoUtil.inserir(transacao, orcamentoVersaoId, imagens);

    return { orcamento_id: orcamento!.id, orcamento_versao_id: orcamentoVersaoId };
};

/** Lança 422 quando o orçamento está fechado ou venceu. */
const conferirEditavel = ({ status, valido_ate }: Pick<typeof orcamentos.$inferSelect, "status" | "valido_ate">) => {
    if (estaFechado(status)) {
        throw new ErroApi(422, "Este orçamento já foi aprovado e não muda mais. Faça um novo.");
    }

    if (estaVencido(status, valido_ate)) {
        throw new ErroApi(422, "Este orçamento venceu. Faça um novo.");
    }
};

/** Lança 404 quando o orçamento é de outra empresa e 422 quando ele não pode mais ser editado. */
export const garantirEditavel = async (empresaId: string, orcamentoId: string) => {
    const [orcamento] = await db
        .select({ status: orcamentos.status, valido_ate: orcamentos.valido_ate })
        .from(orcamentos)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)));

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    conferirEditavel(orcamento);
};

/**
 * Cria a próxima versão, volta o status para gerado e devolve o id dela; o link da anterior deixa de aceitar
 * resposta. Lança 404 quando o orçamento é de outra empresa e 422 quando ele está fechado ou venceu.
 * Sem `imagens`, cada item fica com a foto que tinha na versão anterior.
 */
export const editar = async (
    transacao: Transacao,
    empresaId: string,
    orcamentoId: string,
    dados: DadosOrcamento,
    imagens?: OrcamentoArquivoUtil.ImagensItens,
): Promise<string> => {
    const [registro] = await transacao
        .select({ orcamento: orcamentos, empresa: empresas })
        .from(orcamentos)
        .innerJoin(empresas, eq(empresas.id, orcamentos.empresa_id))
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))
        .for("update", { of: orcamentos });

    if (!registro) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    const { orcamento, empresa } = registro;

    conferirEditavel(orcamento);
    await FuncionalidadeUtil.garantirGeracao(transacao, empresaId);

    // Só depois da trava: a junção na consulta de cima usaria a versão de antes da edição concorrente.
    const anterior = await OrcamentoVersaoUtil.buscarConteudo(transacao, orcamentoId, orcamento.versao_atual);
    const conteudo = OrcamentoConteudoUtil.montar(empresa, dados, {
        numero: orcamento.numero,
        versao: orcamento.versao_atual + 1,
        emissao: new Date(),
    });

    await transacao
        .update(orcamentos)
        .set({
            cliente_id: await ClienteVinculoUtil.vincularEdicao(transacao, empresaId, {
                cliente_id: orcamento.cliente_id,
                anterior: anterior.cliente,
                dados: conteudo.cliente,
            }),
            status: StatusOrcamento.GERADO,
            versao_atual: conteudo.versao,
            total_centavos: conteudo.total_centavos,
            valido_ate: new Date(conteudo.valido_ate),
        })
        .where(eq(orcamentos.id, orcamentoId));

    const imagensVersao =
        imagens ??
        (await OrcamentoArquivoUtil.herdar(transacao, {
            orcamento_id: orcamentoId,
            versao: orcamento.versao_atual,
            itens: conteudo.itens,
        }));
    const orcamentoVersaoId = await OrcamentoVersaoUtil.inserir(transacao, orcamentoId, conteudo);

    await OrcamentoArquivoUtil.inserir(transacao, orcamentoVersaoId, imagensVersao);

    return orcamentoVersaoId;
};

const JUNCAO_VERSAO_ATUAL = and(
    eq(orcamentoVersoes.orcamento_id, orcamentos.id),
    eq(orcamentoVersoes.numero, orcamentos.versao_atual),
);

/** Quantidade e soma por situação dos orçamentos que atendem à condição. */
const resumirSituacoes = async (condicao: SQL | undefined) => {
    const grupos = await db
        .select({
            status: orcamentos.status,
            total: count(),
            soma_centavos: sum(orcamentos.total_centavos).mapWith(Number),
        })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(condicao)
        .groupBy(orcamentos.status);

    const somar = (situacao: SituacaoOrcamento, campo: "total" | "soma_centavos") => {
        return grupos
            .filter((grupo) => STATUS_POR_SITUACAO[situacao].includes(grupo.status))
            .reduce((soma, grupo) => soma + grupo[campo], 0);
    };

    return {
        contagem: Object.fromEntries(
            Object.values(SituacaoOrcamento).map((situacao) => [situacao, somar(situacao, "total")]),
        ) as Record<SituacaoOrcamento, number>,
        somarCentavos: (situacao: SituacaoOrcamento) => somar(situacao, "soma_centavos"),
    };
};

/** Página dos orçamentos da empresa, com o cliente e o primeiro item lidos da versão atual. */
export const listar = async (
    empresaId: string,
    { situacao, cliente_id, busca, direcao, page, rows }: FiltrosOrcamentos,
): Promise<ListaOrcamentos> => {
    const ordenar = direcao === "asc" ? asc : desc;
    const clienteNome = sql<string>`${orcamentoVersoes.conteudo} #>> '{cliente,nome}'`;
    const descricoes = sql`jsonb_path_query_array(${orcamentoVersoes.conteudo}, '$.itens[*].descricao')::text`;
    const numeroBuscado = extrairNumeroOrcamento(busca);
    const condicao = and(
        eq(orcamentos.empresa_id, empresaId),
        cliente_id ? eq(orcamentos.cliente_id, cliente_id) : undefined,
        or(
            contemTexto(clienteNome, busca),
            contemTexto(descricoes, busca),
            numeroBuscado === null ? undefined : eq(orcamentos.numero, numeroBuscado),
        ),
    );

    const consulta = db
        .select({
            id: orcamentos.id,
            numero: orcamentos.numero,
            status: orcamentos.status,
            cliente_nome: clienteNome.as("cliente_nome"),
            descricao: sql<string>`${orcamentoVersoes.conteudo} #>> '{itens,0,descricao}'`.as("descricao"),
            total_itens: sql<number>`jsonb_array_length(${orcamentoVersoes.conteudo} -> 'itens')`.as("total_itens"),
            total_centavos: orcamentos.total_centavos,
            criado_em: orcamentos.criado_em,
        })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(and(condicao, inArray(orcamentos.status, STATUS_POR_SITUACAO[situacao])))
        .orderBy(ordenar(orcamentos.numero))
        .$dynamic();

    const [pagina, { contagem, somarCentavos }] = await Promise.all([
        paginar(consulta, { page, rows }),
        resumirSituacoes(condicao),
    ]);

    return {
        ...pagina,
        soma_centavos: somarCentavos(situacao),
        contagem,
        data: pagina.data.map((orcamento) => ({ ...orcamento, criado_em: orcamento.criado_em.toISOString() })),
    };
};

/** Id da versão atual; lança 404 quando o orçamento não existe ou é de outra empresa. */
export const buscarVersaoAtualId = async (empresaId: string, orcamentoId: string): Promise<string> => {
    const [versao] = await db
        .select({ id: orcamentoVersoes.id })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)));

    if (!versao) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    return versao.id;
};

/** Conteúdo da versão atual; `null` quando o orçamento não existe ou é de outra empresa. */
export const buscarConteudoAtual = async (empresaId: string, orcamentoId: string) => {
    const [versao] = await db
        .select({ conteudo: orcamentoVersoes.conteudo })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)));

    return versao?.conteudo ?? null;
};

/** Orçamento com a versão atual; lança 404 quando não existe ou é de outra empresa. */
export const buscar = async (empresaId: string, orcamentoId: string): Promise<Orcamento> => {
    const [orcamento] = await db
        .select({
            id: orcamentos.id,
            cliente_id: orcamentos.cliente_id,
            status: orcamentos.status,
            conteudo: orcamentoVersoes.conteudo,
            pdf_chave: orcamentoVersoes.pdf_chave,
            pdf_celular_chave: orcamentoVersoes.pdf_celular_chave,
            token: orcamentoVersoes.token,
            criado_em: orcamentos.criado_em,
        })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)));

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    const { pdf_chave, pdf_celular_chave, token, criado_em, ...dados } = orcamento;
    const [temLink, eventos, versoes, pagamento] = await Promise.all([
        FuncionalidadeUtil.pode(db, empresaId, ChaveFuncionalidade.LINK_APROVACAO),
        OrcamentoEventoUtil.listar(empresaId, orcamentoId),
        OrcamentoVersaoUtil.listar(empresaId, orcamentoId),
        CobrancaUtil.montarPagamento({ ...dados, empresa_id: empresaId }),
    ]);

    return {
        ...dados,
        criado_em: criado_em.toISOString(),
        pdf_url: pdf_chave && (await ArmazenamentoUtil.assinarUrl(pdf_chave)),
        pdf_celular_url: pdf_celular_chave && (await ArmazenamentoUtil.assinarUrl(pdf_celular_chave)),
        link_publico: temLink ? new URL(`/o/${token}`, env.APP_URL).href : null,
        eventos,
        versoes,
        pagamento,
    };
};

/** Passa de gerado para enviado; nos outros status não faz nada. Lança 403 sem o link no plano e 422 se venceu. */
export const enviar = async (transacao: Transacao, empresaId: string, orcamentoId: string) => {
    const [orcamento] = await transacao
        .select({
            status: orcamentos.status,
            valido_ate: orcamentos.valido_ate,
            hash: orcamentoVersoes.hash,
        })
        .from(orcamentos)
        .innerJoin(orcamentoVersoes, JUNCAO_VERSAO_ATUAL)
        .where(and(eq(orcamentos.id, orcamentoId), eq(orcamentos.empresa_id, empresaId)))
        .for("update", { of: orcamentos });

    if (!orcamento) {
        throw new ErroApi(404, "Orçamento não encontrado.");
    }

    if (!(await FuncionalidadeUtil.pode(transacao, empresaId, ChaveFuncionalidade.LINK_APROVACAO))) {
        throw new ErroApi(403, "Seu plano não tem o link de aprovação.");
    }

    if (estaVencido(orcamento.status, orcamento.valido_ate)) {
        throw new ErroApi(422, "Este orçamento venceu. Faça um novo para enviar.");
    }

    if (orcamento.status !== StatusOrcamento.GERADO) {
        return;
    }

    await transacao.update(orcamentos).set({ status: StatusOrcamento.ENVIADO }).where(eq(orcamentos.id, orcamentoId));
    await OrcamentoEventoUtil.registrar(transacao, {
        orcamento_id: orcamentoId,
        tipo: TipoEventoOrcamento.ENVIADO,
        versao_hash: orcamento.hash,
    });
};

const STATUS_QUE_EXPIRAM = [
    StatusOrcamento.GERADO,
    StatusOrcamento.ENVIADO,
    StatusOrcamento.VISUALIZADO,
    StatusOrcamento.ALTERACAO_SOLICITADA,
];

/** Marca como expirado, em todas as empresas, o que passou da validade sem aprovação. */
export const expirarVencidos = async (agora = new Date()) => {
    await db
        .update(orcamentos)
        .set({ status: StatusOrcamento.EXPIRADO })
        .where(and(inArray(orcamentos.status, STATUS_QUE_EXPIRAM), lt(orcamentos.valido_ate, agora)));
};
