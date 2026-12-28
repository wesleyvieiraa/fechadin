import { type DadosLogin, PapelUsuario, type UsuarioLogado } from "@fechadin/shared";
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";

import { db } from "../../db/conexao";
import { assinaturas, empresas, planos, planoVersoes, usuarios } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { conferirSenha, gerarHashSenha } from "../../utils/seguranca";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as ConsentimentoUtil from "../privacidade/consentimento.util";

/** Hash conferido quando o e-mail não existe, para a resposta levar o mesmo tempo nos dois casos. */
const hashSenhaInexistente = gerarHashSenha("senha-inexistente");

const buscarCredenciais = async (condicao: SQL | undefined) => {
    const [usuario] = await db
        .select({ id: usuarios.id, empresa_id: usuarios.empresa_id, senha_hash: usuarios.senha_hash })
        .from(usuarios)
        .innerJoin(empresas, eq(empresas.id, usuarios.empresa_id))
        .where(condicao);

    return usuario;
};

export const buscarCredenciaisPorId = (usuarioId: string) => buscarCredenciais(eq(usuarios.id, usuarioId));

/** Dono da empresa que usa o número; `undefined` quando o número não tem conta. */
export const buscarDonoPorWhatsapp = (waId: string) => {
    return buscarCredenciais(and(eq(empresas.wa_id, waId), eq(usuarios.papel, PapelUsuario.DONO)));
};

export const buscarPorEmail = (email: string) => buscarCredenciais(eq(usuarios.email, email));

/** Confere e-mail e senha; lança 401 com a mesma mensagem nos dois casos. */
export const autenticarPorSenha = async ({ email, senha }: DadosLogin) => {
    const usuario = await buscarPorEmail(email.toLowerCase());
    const senhaCorreta = await conferirSenha(usuario?.senha_hash ?? (await hashSenhaInexistente), senha);

    if (!usuario || !senhaCorreta) {
        throw new ErroApi(401, "E-mail ou senha incorretos.");
    }

    return usuario;
};

/** Confirma a identidade de quem já está na sessão; lança 422, porque o 401 encerraria a sessão no front. */
export const exigirSenha = async (usuarioId: string, senha: string) => {
    const usuario = await buscarCredenciaisPorId(usuarioId);

    if (!usuario || !(await conferirSenha(usuario.senha_hash, senha))) {
        throw new ErroApi(422, "Senha incorreta.");
    }
};

/** Lança 422 quando a senha é igual à atual. */
export const exigirSenhaDiferente = async (usuarioId: string, senha: string) => {
    const usuario = await buscarCredenciaisPorId(usuarioId);

    if (usuario && (await conferirSenha(usuario.senha_hash, senha))) {
        throw new ErroApi(422, "Escolha uma senha diferente da que enviamos no WhatsApp.");
    }
};

/** Dados públicos do usuário com a empresa e a assinatura; `undefined` quando não existe. */
export const buscarLogado = async (usuarioId: string): Promise<UsuarioLogado | undefined> => {
    const [usuario] = await db
        .select({
            id: usuarios.id,
            empresa_id: usuarios.empresa_id,
            nome: usuarios.nome,
            email: usuarios.email,
            papel: usuarios.papel,
            empresa_nome: empresas.nome,
            plano_nome: planos.nome,
            assinatura_status: assinaturas.status,
            teste_termina_em: assinaturas.teste_termina_em,
            bloqueio_manual: sql<boolean>`${assinaturas.bloqueio_manual_em} is not null`,
            senha_provisoria: usuarios.senha_provisoria,
            assistente_pendente: sql<boolean>`${empresas.assistente_encerrado_em} is null`,
        })
        .from(usuarios)
        .innerJoin(empresas, eq(empresas.id, usuarios.empresa_id))
        .innerJoin(assinaturas, eq(assinaturas.empresa_id, empresas.id))
        .innerJoin(planoVersoes, eq(planoVersoes.id, assinaturas.plano_versao_id))
        .innerJoin(planos, eq(planos.id, planoVersoes.plano_id))
        .where(eq(usuarios.id, usuarioId));

    if (!usuario) {
        return undefined;
    }

    const { funcionalidades } = await FuncionalidadeUtil.buscarCondicoes(db, usuario.empresa_id);

    return {
        ...usuario,
        funcionalidades,
        teste_termina_em: usuario.teste_termina_em?.toISOString() ?? null,
        documentos_pendentes: await ConsentimentoUtil.listarPendentes(db, usuario.id),
        suporte: null,
    };
};

export const trocarSenha = async (usuarioId: string, senha: string) => {
    await db
        .update(usuarios)
        .set({ senha_hash: await gerarHashSenha(senha), senha_provisoria: false })
        .where(eq(usuarios.id, usuarioId));
};

/** Mantém a data da primeira verificação. */
export const marcarEmailVerificado = async (usuarioId: string) => {
    await db
        .update(usuarios)
        .set({ email_verificado_em: new Date() })
        .where(and(eq(usuarios.id, usuarioId), isNull(usuarios.email_verificado_em)));
};
