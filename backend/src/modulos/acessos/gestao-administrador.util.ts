import {
    type Administrador,
    type AdministradorLogado,
    type DadosAdministrador,
    descreverDependenciaFaltando,
    type FiltrosAdministradores,
    type Segredo2fa,
} from "@fechadin/shared";
import { and, asc, count, desc, eq, ne, or, sql } from "drizzle-orm";
import { toDataURL as gerarQrCode } from "qrcode";

import { type Db, db, type Transacao } from "../../db/conexao";
import { administradores, perfisAcesso } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import { cifrar, gerarHashSenha } from "../../utils/seguranca";
import * as AdministradorUtil from "../autenticacao-admin/administrador.util";
import * as Codigo2faUtil from "../autenticacao-admin/codigo-2fa.util";
import * as PerfilAcessoUtil from "./perfil-acesso.util";

type Acesso = Pick<DadosAdministrador, "perfil_id" | "sobreposicoes">;

const COLUNAS_ORDENACAO = { nome: sql`lower(${administradores.nome})`, criado_em: administradores.criado_em };

const montarConsulta = (transacao: Db | Transacao) => {
    return transacao
        .select({
            id: administradores.id,
            nome: administradores.nome,
            email: administradores.email,
            perfil: { id: perfisAcesso.id, nome: perfisAcesso.nome, acesso_total: perfisAcesso.acesso_total },
            sobreposicoes: administradores.sobreposicoes,
            criado_em: administradores.criado_em,
        })
        .from(administradores)
        .innerJoin(perfisAcesso, eq(perfisAcesso.id, administradores.perfil_id));
};

export const listar = (filtros: FiltrosAdministradores) => {
    const ordenar = filtros.direcao === "asc" ? asc : desc;
    const consulta = montarConsulta(db)
        .where(or(contemTexto(administradores.nome, filtros.busca), contemTexto(administradores.email, filtros.busca)))
        .orderBy(ordenar(COLUNAS_ORDENACAO[filtros.ordenar_por]), asc(administradores.id))
        .$dynamic();

    return paginar(consulta, filtros);
};

/** Lança 404 quando o administrador não existe. */
export const buscar = async (transacao: Db | Transacao, administradorId: string): Promise<Administrador> => {
    const [administrador] = await montarConsulta(transacao).where(eq(administradores.id, administradorId));

    if (!administrador) {
        throw new ErroApi(404, "Administrador não encontrado.");
    }

    return { ...administrador, criado_em: administrador.criado_em.toISOString() };
};

/** Campos que interessam à auditoria. */
export const resumir = ({ nome, email, perfil, sobreposicoes }: Administrador) => ({
    nome,
    email,
    perfil: perfil.nome,
    sobreposicoes,
});

const montarSegredo = async (segredo: string, email: string): Promise<Segredo2fa> => ({
    segredo,
    qr_code: await gerarQrCode(Codigo2faUtil.montarUrl(segredo, email), { margin: 1, width: 240 }),
});

const garantirEmailLivre = async (transacao: Transacao, email: string, administradorId?: string) => {
    const [existente] = await transacao
        .select({ id: administradores.id })
        .from(administradores)
        .where(eq(administradores.email, AdministradorUtil.normalizarEmail(email)));

    if (existente && existente.id !== administradorId) {
        throw new ErroApi(422, "Já existe um administrador com esse e-mail.");
    }
};

/** Lança 422 no acesso incoerente e 403 no que passa do acesso de quem pede. */
const garantirAcessoNovo = async (
    transacao: Transacao,
    autor: AdministradorLogado,
    { perfil_id, sobreposicoes }: Acesso,
) => {
    const perfil = await PerfilAcessoUtil.buscar(transacao, perfil_id);
    const permissoes = PerfilAcessoUtil.calcularPermissoes(perfil, sobreposicoes);
    const faltando = descreverDependenciaFaltando(permissoes);

    if (perfil.acesso_total && Object.keys(sobreposicoes).length > 0) {
        throw new ErroApi(422, "O perfil com acesso total não aceita mudanças só para uma pessoa.");
    }

    if (faltando) {
        throw new ErroApi(422, faltando);
    }

    PerfilAcessoUtil.garantirAlcance(autor, permissoes);
};

/** Busca a conta e lança 403 quando ela tem mais acesso do que quem pede. */
const buscarAlteravel = async (transacao: Transacao, autor: AdministradorLogado, administradorId: string) => {
    const administrador = await buscar(transacao, administradorId);
    const perfil = await PerfilAcessoUtil.buscar(transacao, administrador.perfil.id);

    PerfilAcessoUtil.garantirAlcance(autor, PerfilAcessoUtil.calcularPermissoes(perfil, administrador.sobreposicoes));

    return administrador;
};

/** Trava o perfil de acesso total, para duas mudanças juntas não tirarem as últimas contas dele. */
const garantirOutroAcessoTotal = async (transacao: Transacao, { id, perfil }: Administrador) => {
    if (!perfil.acesso_total) {
        return;
    }

    await transacao.select().from(perfisAcesso).where(eq(perfisAcesso.id, perfil.id)).for("update");

    const [outros] = await transacao
        .select({ quantidade: count() })
        .from(administradores)
        .where(and(eq(administradores.perfil_id, perfil.id), ne(administradores.id, id)));

    if (outros!.quantidade === 0) {
        throw new ErroApi(422, "Essa é a única conta com acesso total. Dê esse perfil a outra pessoa antes.");
    }
};

/** O segredo do 2FA só existe em texto puro nesta resposta. */
export const criar = async (transacao: Transacao, autor: AdministradorLogado, dados: DadosAdministrador) => {
    await garantirAcessoNovo(transacao, autor, dados);
    await garantirEmailLivre(transacao, dados.email);

    const { administrador, segredo_2fa } = await AdministradorUtil.criar(transacao, dados);

    return {
        administrador: await buscar(transacao, administrador.id),
        segredo_2fa: await montarSegredo(segredo_2fa, administrador.email),
    };
};

const temMesmoAcesso = ({ perfil, sobreposicoes }: Administrador, novo: Acesso): boolean => {
    const ordenar = (mapa: object) => JSON.stringify(Object.entries(mapa).sort());

    return perfil.id === novo.perfil_id && ordenar(sobreposicoes) === ordenar(novo.sobreposicoes);
};

/** Senha vazia mantém a atual; senha nova encerra as sessões abertas. Ninguém muda o próprio acesso. */
export const editar = async (
    transacao: Transacao,
    autor: AdministradorLogado,
    administradorId: string,
    { nome, email, senha, perfil_id, sobreposicoes }: DadosAdministrador,
) => {
    const antes = await buscarAlteravel(transacao, autor, administradorId);

    if (!temMesmoAcesso(antes, { perfil_id, sobreposicoes })) {
        if (autor.id === administradorId) {
            throw new ErroApi(422, "Você não pode mudar o seu próprio acesso.");
        }

        await garantirAcessoNovo(transacao, autor, { perfil_id, sobreposicoes });
    }

    if (antes.perfil.id !== perfil_id) {
        await garantirOutroAcessoTotal(transacao, antes);
    }

    await garantirEmailLivre(transacao, email, administradorId);
    await transacao
        .update(administradores)
        .set({
            nome,
            email: AdministradorUtil.normalizarEmail(email),
            perfil_id,
            sobreposicoes,
            ...(senha && { senha_hash: await gerarHashSenha(senha), sessoes_validas_desde: new Date() }),
        })
        .where(eq(administradores.id, administradorId));

    return { antes, depois: await buscar(transacao, administradorId) };
};

/** Troca o segredo do aplicativo autenticador: o antigo e as sessões abertas param de valer. */
export const redefinir2fa = async (transacao: Transacao, autor: AdministradorLogado, administradorId: string) => {
    const administrador = await buscarAlteravel(transacao, autor, administradorId);
    const segredo = Codigo2faUtil.gerarSegredo();

    await transacao
        .update(administradores)
        .set({ segredo_2fa_cifrado: cifrar(segredo), sessoes_validas_desde: new Date() })
        .where(eq(administradores.id, administradorId));

    return montarSegredo(segredo, administrador.email);
};

export const excluir = async (transacao: Transacao, autor: AdministradorLogado, administradorId: string) => {
    if (autor.id === administradorId) {
        throw new ErroApi(422, "Você não pode excluir a sua própria conta.");
    }

    const administrador = await buscarAlteravel(transacao, autor, administradorId);

    await garantirOutroAcessoTotal(transacao, administrador);
    await transacao.delete(administradores).where(eq(administradores.id, administradorId));

    return administrador;
};
