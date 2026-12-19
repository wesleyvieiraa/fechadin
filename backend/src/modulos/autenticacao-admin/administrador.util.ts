import type { AdministradorLogado, DadosAdministrador, DadosLoginAdmin } from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { administradores, perfisAcesso } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { cifrar, conferirSenha, decifrar, gerarHashSenha } from "../../utils/seguranca";
import * as PerfilAcessoUtil from "../acessos/perfil-acesso.util";
import * as Codigo2faUtil from "./codigo-2fa.util";

type DadosNovoAdministrador = Omit<DadosAdministrador, "sobreposicoes"> &
    Partial<Pick<DadosAdministrador, "sobreposicoes">>;

/** Hash conferido quando o e-mail não existe, para a resposta levar o mesmo tempo nos dois casos. */
const hashSenhaInexistente = gerarHashSenha("senha-inexistente");

export const normalizarEmail = (email: string): string => email.trim().toLowerCase();

/** Cria o administrador e devolve o segredo do 2FA em texto puro, que só fica disponível neste momento. */
export const criar = async (transacao: Db | Transacao, dados: DadosNovoAdministrador) => {
    const segredo2fa = Codigo2faUtil.gerarSegredo();

    const [administrador] = await transacao
        .insert(administradores)
        .values({
            nome: dados.nome,
            email: normalizarEmail(dados.email),
            senha_hash: await gerarHashSenha(dados.senha),
            segredo_2fa_cifrado: cifrar(segredo2fa),
            perfil_id: dados.perfil_id,
            sobreposicoes: dados.sobreposicoes,
        })
        .returning({ id: administradores.id, email: administradores.email });

    return { administrador: administrador!, segredo_2fa: segredo2fa };
};

/**
 * Dados públicos e permissões do administrador; `undefined` quando não existe ou quando a sessão foi aberta
 * antes da última troca de senha ou de 2FA.
 */
export const buscarLogado = async (
    administradorId: string,
    sessaoAbertaEm = new Date(),
): Promise<AdministradorLogado | undefined> => {
    const [registro] = await db
        .select({ administrador: administradores, perfil: perfisAcesso })
        .from(administradores)
        .innerJoin(perfisAcesso, eq(perfisAcesso.id, administradores.perfil_id))
        .where(eq(administradores.id, administradorId));

    if (!registro) {
        return undefined;
    }

    const { administrador, perfil } = registro;
    const { sessoes_validas_desde } = administrador;

    if (sessoes_validas_desde && sessaoAbertaEm < sessoes_validas_desde) {
        return undefined;
    }

    return {
        id: administrador.id,
        nome: administrador.nome,
        email: administrador.email,
        perfil: { id: perfil.id, nome: perfil.nome, acesso_total: perfil.acesso_total },
        permissoes: PerfilAcessoUtil.calcularPermissoes(perfil, administrador.sobreposicoes),
    };
};

/** Confere e-mail e senha e devolve o id; lança 401 com a mesma mensagem em qualquer falha. */
export const conferirCredenciais = async (dados: DadosLoginAdmin): Promise<string> => {
    const [administrador] = await db
        .select({ id: administradores.id, senha_hash: administradores.senha_hash })
        .from(administradores)
        .where(eq(administradores.email, normalizarEmail(dados.email)));

    const senhaCorreta = await conferirSenha(administrador?.senha_hash ?? (await hashSenhaInexistente), dados.senha);

    if (!administrador || !senhaCorreta) {
        throw new ErroApi(401, "E-mail ou senha incorretos.");
    }

    return administrador.id;
};

/** Confere o código 2FA e o marca como usado; lança 422 quando ele está errado ou já foi usado. */
export const conferirCodigo2fa = async (administradorId: string, codigo: string): Promise<AdministradorLogado> => {
    const [administrador] = await db.select().from(administradores).where(eq(administradores.id, administradorId));

    const codigoCorreto = administrador && Codigo2faUtil.conferir(decifrar(administrador.segredo_2fa_cifrado), codigo);

    if (!codigoCorreto || !(await Codigo2faUtil.consumir(administrador.id, codigo))) {
        throw new ErroApi(422, "Código incorreto. Confira no aplicativo e tente de novo.");
    }

    return (await buscarLogado(administrador.id))!;
};
