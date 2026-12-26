import {
    type AtendimentoAdmin,
    AutorAtendimento,
    type FiltrosAtendimentosAdmin,
    type ListaAtendimentosAdmin,
    PapelUsuario,
    type ResumoAtendimentoAdmin,
    StatusAtendimento,
} from "@fechadin/shared";
import { and, asc, count, desc, eq, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db, type Transacao } from "../../db/conexao";
import { atendimentoMensagens, atendimentos, empresas, usuarios } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as AtendimentoMensagemUtil from "./atendimento-mensagem.util";

const consultarResumos = () => {
    const datas = AtendimentoMensagemUtil.montarDatas();
    const consulta = db
        .select({
            id: atendimentos.id,
            tipo: atendimentos.tipo,
            status: atendimentos.status,
            assunto: atendimentos.assunto,
            empresa_id: atendimentos.empresa_id,
            empresa_nome: empresas.nome,
            aguardando_resposta: sql<boolean>`(
                ${atendimentos.status} <> ${StatusAtendimento.RESOLVIDO}
                and coalesce(${datas.ultima_cliente_em} > coalesce(${datas.ultima_suporte_em}, '-infinity'), false)
            )`,
            ultima_mensagem_em: datas.ultima_em,
            criado_em: atendimentos.criado_em,
        })
        .from(atendimentos)
        .innerJoin(empresas, eq(empresas.id, atendimentos.empresa_id))
        .innerJoin(datas, eq(datas.atendimento_id, atendimentos.id))
        .$dynamic();

    return { consulta, datas };
};

type RegistroResumo = Awaited<ReturnType<typeof consultarResumos>["consulta"]>[number];

const montarResumo = ({ ultima_mensagem_em, criado_em, ...atendimento }: RegistroResumo): ResumoAtendimentoAdmin => ({
    ...atendimento,
    ultima_mensagem_em: (ultima_mensagem_em ?? criado_em).toISOString(),
    criado_em: criado_em.toISOString(),
});

const condicaoTipo = (tipo: FiltrosAtendimentosAdmin["tipo"]) => {
    return tipo === "todos" ? undefined : eq(atendimentos.tipo, tipo);
};

/** Quantos atendimentos do tipo há em cada situação. */
const contarSituacoes = async (
    tipo: FiltrosAtendimentosAdmin["tipo"],
): Promise<ListaAtendimentosAdmin["contagens"]> => {
    const registros = await db
        .select({ status: atendimentos.status, total: count() })
        .from(atendimentos)
        .where(condicaoTipo(tipo))
        .groupBy(atendimentos.status);
    const contar = (status: StatusAtendimento) => registros.find((registro) => registro.status === status)?.total ?? 0;

    return {
        todas: registros.reduce((soma, { total }) => soma + total, 0),
        recebido: contar(StatusAtendimento.RECEBIDO),
        em_analise: contar(StatusAtendimento.EM_ANALISE),
        resolvido: contar(StatusAtendimento.RESOLVIDO),
    };
};

/** Atendimentos de todas as empresas. */
export const listar = async (filtros: FiltrosAtendimentosAdmin): Promise<ListaAtendimentosAdmin> => {
    const { consulta, datas } = consultarResumos();
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const colunasOrdenacao = { ultima_mensagem_em: datas.ultima_em, criado_em: atendimentos.criado_em };

    const [pagina, contagens] = await Promise.all([
        paginar(
            consulta
                .where(
                    and(
                        filtros.situacao === "todas" ? undefined : eq(atendimentos.status, filtros.situacao),
                        condicaoTipo(filtros.tipo),
                        or(contemTexto(atendimentos.assunto, filtros.busca), contemTexto(empresas.nome, filtros.busca)),
                    ),
                )
                .orderBy(ordenar(colunasOrdenacao[filtros.ordenar_por]), ordenar(atendimentos.id)),
            filtros,
        ),
        contarSituacoes(filtros.tipo),
    ]);

    return { ...pagina, data: pagina.data.map(montarResumo), contagens };
};

/** Lança `ErroApi` 404 quando o atendimento não existe. */
export const buscar = async (atendimentoId: string): Promise<AtendimentoAdmin> => {
    const { consulta } = consultarResumos();
    const [atendimento] = await consulta.where(eq(atendimentos.id, atendimentoId));

    if (!atendimento) {
        throw new ErroApi(404, "Atendimento não encontrado.");
    }

    const [usuario] = await db
        .select({ nome: usuarios.nome, email: usuarios.email })
        .from(atendimentos)
        .innerJoin(usuarios, eq(usuarios.id, atendimentos.usuario_id))
        .where(eq(atendimentos.id, atendimentoId));

    return {
        ...montarResumo(atendimento),
        usuario_nome: usuario?.nome ?? null,
        usuario_email: usuario?.email ?? null,
        mensagens: await AtendimentoMensagemUtil.listar(atendimentoId, { comNomeSuporte: true }),
    };
};

/** Trava a linha até o fim da transação; lança `ErroApi` 404 quando ela não existe. */
const travar = async (transacao: Transacao, atendimentoId: string) => {
    const [atendimento] = await transacao
        .select({ empresa_id: atendimentos.empresa_id, status: atendimentos.status })
        .from(atendimentos)
        .where(eq(atendimentos.id, atendimentoId))
        .for("update");

    if (!atendimento) {
        throw new ErroApi(404, "Atendimento não encontrado.");
    }

    return atendimento;
};

/** Grava a resposta do suporte sem mudar a situação. */
export const responder = async (
    transacao: Transacao,
    atendimentoId: string,
    administradorId: string,
    texto: string,
) => {
    const { empresa_id } = await travar(transacao, atendimentoId);
    const mensagemId = await AtendimentoMensagemUtil.inserir(transacao, {
        atendimento_id: atendimentoId,
        autor: AutorAtendimento.SUPORTE,
        administrador_id: administradorId,
        texto,
    });

    return { empresa_id, mensagem_id: mensagemId };
};

/** Devolve a empresa e a situação anterior. */
export const mudarStatus = async (transacao: Transacao, atendimentoId: string, status: StatusAtendimento) => {
    const anterior = await travar(transacao, atendimentoId);

    await transacao.update(atendimentos).set({ status }).where(eq(atendimentos.id, atendimentoId));

    return anterior;
};

const donos = alias(usuarios, "donos");

/** Dados dos avisos de uma mensagem; o e-mail é de quem abriu ou, sem ele, do dono. `null` com a conta excluída. */
export const buscarAviso = async (mensagemId: string) => {
    const [aviso] = await db
        .select({
            atendimento_id: atendimentos.id,
            tipo: atendimentos.tipo,
            assunto: atendimentos.assunto,
            empresa_id: atendimentos.empresa_id,
            empresa_nome: empresas.nome,
            email: sql<string>`coalesce(${usuarios.email}, ${donos.email})`,
        })
        .from(atendimentoMensagens)
        .innerJoin(atendimentos, eq(atendimentos.id, atendimentoMensagens.atendimento_id))
        .innerJoin(empresas, eq(empresas.id, atendimentos.empresa_id))
        .innerJoin(donos, and(eq(donos.empresa_id, empresas.id), eq(donos.papel, PapelUsuario.DONO)))
        .leftJoin(usuarios, eq(usuarios.id, atendimentos.usuario_id))
        .where(eq(atendimentoMensagens.id, mensagemId));

    return aviso ?? null;
};
