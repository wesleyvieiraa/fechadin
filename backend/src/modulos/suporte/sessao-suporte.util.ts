import {
    AcaoAuditoria,
    type AdministradorLogado,
    type ConviteSuporte,
    type DadosEntradaSuporte,
    EntidadeAuditoria,
    PapelUsuario,
    PermissaoAdmin,
    PERMISSOES_ADMIN,
    type SessaoSuporte,
} from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { env } from "../../config/env";
import { redis } from "../../config/redis";
import { db } from "../../db/conexao";
import { usuarios } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { gerarHashSha256, gerarToken } from "../../utils/seguranca";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import type { SuporteSessao } from "../autenticacao/sessao-usuario.util";
import * as EmpresaUtil from "../empresas/empresa.util";

const DURACAO_CONVITE_SEGUNDOS = 2 * 60;

type Convite = SuporteSessao & { usuario_id: string };

/** O Redis guarda só o hash do token, que viaja no endereço aberto pelo admin. */
const montarChave = (token: string) => `convite_suporte:${gerarHashSha256(token)}`;

/** Lança 403 quando o administrador não pode abrir a sessão no modo pedido. */
const garantirPermissao = (administrador: AdministradorLogado, somenteLeitura: boolean) => {
    const permissao = somenteLeitura ? PermissaoAdmin.CLIENTES_ENTRAR : PermissaoAdmin.CLIENTES_ENTRAR_EDITANDO;

    if (!administrador.permissoes.includes(permissao)) {
        throw new ErroApi(403, `Seu acesso não inclui: ${PERMISSOES_ADMIN[permissao].rotulo}.`);
    }
};

/** Dono da empresa; lança 404 quando a empresa não existe e 422 quando ela está sem dono. */
const buscarDono = async (empresaId: string) => {
    await EmpresaUtil.buscar(empresaId);

    const [dono] = await db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(and(eq(usuarios.empresa_id, empresaId), eq(usuarios.papel, PapelUsuario.DONO)))
        .limit(1);

    if (!dono) {
        throw new ErroApi(422, "Este cliente não tem um usuário para entrar.");
    }

    return dono;
};

/**
 * Registra a entrada na auditoria e devolve o endereço da plataforma com um convite de uso único,
 * que vale por dois minutos. O token vai no fragmento (`#`), que o navegador não envia ao servidor.
 */
export const criarConvite = async (
    administrador: AdministradorLogado,
    empresaId: string,
    { somente_leitura }: DadosEntradaSuporte,
    ip: string,
): Promise<ConviteSuporte> => {
    garantirPermissao(administrador, somente_leitura);

    const dono = await buscarDono(empresaId);
    const token = gerarToken();
    const convite: Convite = { usuario_id: dono.id, administrador_id: administrador.id, somente_leitura };

    await AuditoriaUtil.registrar(db, {
        administrador_id: administrador.id,
        acao: AcaoAuditoria.ENTRAR_COMO_CLIENTE,
        entidade: EntidadeAuditoria.EMPRESAS,
        entidade_id: empresaId,
        antes: null,
        depois: { somente_leitura, usuario_id: dono.id },
        ip,
    });
    await redis.set(montarChave(token), JSON.stringify(convite), "EX", DURACAO_CONVITE_SEGUNDOS);

    return { url: `${env.APP_URL}/suporte#token=${token}` };
};

/** Gasta o convite; lança 401 quando ele não existe, venceu ou já foi usado. */
export const consumirConvite = async (token: string): Promise<Convite> => {
    const conteudo = await redis.getdel(montarChave(token));

    if (!conteudo) {
        throw new ErroApi(401, "Este link de acesso venceu ou já foi usado. Gere outro no painel do admin.");
    }

    return JSON.parse(conteudo) as Convite;
};

/** Registra na auditoria uma alteração feita pelo administrador na sessão de suporte. */
export const registrarAlteracao = async (
    suporte: SessaoSuporte,
    empresaId: string,
    alteracao: { metodo: string; rota: string; ip: string },
) => {
    await AuditoriaUtil.registrar(db, {
        administrador_id: suporte.administrador_id,
        acao: AcaoAuditoria.ALTERAR_COMO_CLIENTE,
        entidade: EntidadeAuditoria.EMPRESAS,
        entidade_id: empresaId,
        antes: null,
        depois: { metodo: alteracao.metodo, rota: alteracao.rota },
        ip: alteracao.ip,
    });
};
