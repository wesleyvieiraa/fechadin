import {
    ChaveFuncionalidade,
    COR_PADRAO_MARCA,
    type DadosAprovacaoOrcamento,
    type DadosPedidoAlteracao,
    estaFechado,
    estaVencido,
    type OrcamentoPublico,
    SituacaoLink,
    StatusOrcamento,
    TipoEventoOrcamento,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { orcamentoEventos, orcamentos, orcamentoVersoes, templates } from "../../db/schema";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import { ErroApi } from "../../utils/erros";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as CobrancaUtil from "../recebimentos/cobranca.util";
import * as OrcamentoEventoUtil from "./orcamento-evento.util";

/** De onde veio o acesso, guardado com o evento. */
export type Visitante = { ip: string; user_agent: string | null };

/** O que mudou, para avisar a empresa depois do commit. */
type EventoRegistrado = { empresa_id: string; orcamento_id: string; orcamento_evento_id: string };

const STATUS_ANTES_DE_ABRIR: StatusOrcamento[] = [StatusOrcamento.GERADO, StatusOrcamento.ENVIADO];

const montarConsulta = (transacao: Db | Transacao, token: string) => {
    return transacao
        .select({
            orcamento_id: orcamentos.id,
            empresa_id: orcamentos.empresa_id,
            status: orcamentos.status,
            versao_atual: orcamentos.versao_atual,
            numero_versao: orcamentoVersoes.numero,
            conteudo: orcamentoVersoes.conteudo,
            hash: orcamentoVersoes.hash,
            pdf_chave: orcamentoVersoes.pdf_chave,
            pdf_celular_chave: orcamentoVersoes.pdf_celular_chave,
        })
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(eq(orcamentoVersoes.token, token));
};

type VersaoPublica = Awaited<ReturnType<typeof montarConsulta>>[number];

const exigirVersao = (versao: VersaoPublica | undefined): VersaoPublica => {
    if (!versao) {
        throw new ErroApi(404, "Orçamento não encontrado. Confira o link que você recebeu.");
    }

    return versao;
};

const obterSituacao = ({ versao_atual, numero_versao, status, conteudo }: VersaoPublica): SituacaoLink => {
    if (numero_versao !== versao_atual) {
        return SituacaoLink.ATUALIZADO;
    }

    return estaVencido(status, conteudo.valido_ate) ? SituacaoLink.VENCIDO : SituacaoLink.DISPONIVEL;
};

const buscarAprovacao = async (versao: VersaoPublica) => {
    const [aprovacao] = await db
        .select({ nome: orcamentoEventos.nome, criado_em: orcamentoEventos.criado_em })
        .from(orcamentoEventos)
        .where(
            and(
                eq(orcamentoEventos.orcamento_id, versao.orcamento_id),
                eq(orcamentoEventos.versao_hash, versao.hash),
                eq(orcamentoEventos.tipo, TipoEventoOrcamento.APROVADO),
            ),
        );

    return aprovacao ? { nome: aprovacao.nome!, aprovado_em: aprovacao.criado_em.toISOString() } : null;
};

/** Não registra a visita. Lança 404 quando o token não existe. */
export const buscar = async (token: string): Promise<OrcamentoPublico> => {
    const versao = exigirVersao((await montarConsulta(db, token))[0]);
    const { conteudo, empresa_id, orcamento_id, status, pdf_chave, pdf_celular_chave } = versao;
    const situacao = obterSituacao(versao);

    if (situacao !== SituacaoLink.DISPONIVEL) {
        const { nome, telefone } = conteudo.empresa;

        return { situacao, empresa: { nome, telefone } };
    }

    const [[template], semMarcaDagua, aprovacao, pagamento] = await Promise.all([
        db.select().from(templates).where(eq(templates.empresa_id, empresa_id)),
        FuncionalidadeUtil.pode(db, empresa_id, ChaveFuncionalidade.SEM_MARCA_DAGUA),
        buscarAprovacao(versao),
        CobrancaUtil.montarPagamentoPublico({ id: orcamento_id, empresa_id, status, conteudo }),
    ]);

    return {
        situacao,
        status,
        conteudo: { ...conteudo, cliente: { nome: conteudo.cliente.nome } },
        aparencia: {
            cor_principal: template?.cor_principal ?? COR_PADRAO_MARCA,
            logo_url: template?.logo_chave ? await ArmazenamentoUtil.assinarUrl(template.logo_chave) : null,
        },
        aprovacao,
        pdf_url: pdf_chave && (await ArmazenamentoUtil.assinarUrl(pdf_chave)),
        pdf_celular_url: pdf_celular_chave && (await ArmazenamentoUtil.assinarUrl(pdf_celular_chave)),
        com_marca_dagua: !semMarcaDagua,
        pagamento,
    };
};

/** Versão com o orçamento travado até o fim da transação, para duas respostas ao mesmo tempo não se atropelarem. */
const travar = async (transacao: Transacao, token: string) => {
    const [versao] = await montarConsulta(transacao, token).for("update", { of: orcamentos });

    return exigirVersao(versao);
};

/** Trava a versão e lança 422 quando ela não aceita mais resposta. */
const travarParaResponder = async (transacao: Transacao, token: string) => {
    const versao = await travar(transacao, token);
    const situacao = obterSituacao(versao);

    if (situacao === SituacaoLink.ATUALIZADO) {
        throw new ErroApi(422, "Este orçamento foi atualizado. Peça o link novo à empresa.");
    }

    if (situacao === SituacaoLink.VENCIDO) {
        throw new ErroApi(422, "Este orçamento venceu. Peça um novo à empresa.");
    }

    if (estaFechado(versao.status)) {
        throw new ErroApi(422, "Este orçamento já foi aprovado.");
    }

    return versao;
};

const mudarStatus = async (transacao: Transacao, orcamentoId: string, status: StatusOrcamento) => {
    await transacao.update(orcamentos).set({ status }).where(eq(orcamentos.id, orcamentoId));
};

/** Registra só a primeira visita de cada versão; devolve `null` quando não há nada novo. */
export const visualizar = async (
    transacao: Transacao,
    token: string,
    visitante: Visitante,
): Promise<EventoRegistrado | null> => {
    const versao = await travar(transacao, token);
    const { orcamento_id, empresa_id, hash } = versao;

    if (obterSituacao(versao) !== SituacaoLink.DISPONIVEL) {
        return null;
    }

    const [visita] = await transacao
        .select({ id: orcamentoEventos.id })
        .from(orcamentoEventos)
        .where(
            and(
                eq(orcamentoEventos.orcamento_id, orcamento_id),
                eq(orcamentoEventos.versao_hash, hash),
                eq(orcamentoEventos.tipo, TipoEventoOrcamento.VISUALIZADO),
            ),
        );

    if (visita) {
        return null;
    }

    if (STATUS_ANTES_DE_ABRIR.includes(versao.status)) {
        await mudarStatus(transacao, orcamento_id, StatusOrcamento.VISUALIZADO);
    }

    const orcamentoEventoId = await OrcamentoEventoUtil.registrar(transacao, {
        orcamento_id,
        tipo: TipoEventoOrcamento.VISUALIZADO,
        versao_hash: hash,
        ...visitante,
    });

    return { empresa_id, orcamento_id, orcamento_evento_id: orcamentoEventoId };
};

/** Também abre a primeira etapa do pagamento, quando ele é pelo link. */
export const aprovar = async (
    transacao: Transacao,
    token: string,
    { nome }: DadosAprovacaoOrcamento,
    visitante: Visitante,
): Promise<EventoRegistrado> => {
    const { orcamento_id, empresa_id, conteudo, hash } = await travarParaResponder(transacao, token);

    await mudarStatus(transacao, orcamento_id, StatusOrcamento.APROVADO);
    await CobrancaUtil.abrirProxima(transacao, { id: orcamento_id, empresa_id, conteudo });

    const orcamentoEventoId = await OrcamentoEventoUtil.registrar(transacao, {
        orcamento_id,
        tipo: TipoEventoOrcamento.APROVADO,
        versao_hash: hash,
        nome,
        ...visitante,
    });

    return { empresa_id, orcamento_id, orcamento_evento_id: orcamentoEventoId };
};

export const pedirAlteracao = async (
    transacao: Transacao,
    token: string,
    { mensagem }: DadosPedidoAlteracao,
    visitante: Visitante,
): Promise<EventoRegistrado> => {
    const { orcamento_id, empresa_id, hash } = await travarParaResponder(transacao, token);

    await mudarStatus(transacao, orcamento_id, StatusOrcamento.ALTERACAO_SOLICITADA);

    const orcamentoEventoId = await OrcamentoEventoUtil.registrar(transacao, {
        orcamento_id,
        tipo: TipoEventoOrcamento.ALTERACAO_SOLICITADA,
        versao_hash: hash,
        mensagem,
        ...visitante,
    });

    return { empresa_id, orcamento_id, orcamento_evento_id: orcamentoEventoId };
};
