import type { SobreposicoesPermissao } from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { env } from "../../config/env";
import { db } from "../../db/conexao";
import { perfisAcesso } from "../../db/schema";
import { semearPerfis } from "../../db/seeds/perfis.seed";
import * as AdministradorUtil from "../../modulos/autenticacao-admin/administrador.util";
import * as SessaoAdminUtil from "../../modulos/autenticacao-admin/sessao-admin.util";

type PerfilInicial = "Administrador" | "Suporte";

/** Id de um dos perfis iniciais, criados na primeira vez. */
export const obterPerfil = async (nome: PerfilInicial): Promise<string> => {
    await semearPerfis();

    const [perfil] = await db.select({ id: perfisAcesso.id }).from(perfisAcesso).where(eq(perfisAcesso.nome, nome));

    return perfil!.id;
};

/** Cria um administrador logado e devolve os cabeçalhos que o `app.inject` precisa em `/admin`. */
export const criarSessaoAdmin = async (
    perfil: PerfilInicial = "Administrador",
    sobreposicoes: SobreposicoesPermissao = {},
) => {
    const { administrador } = await AdministradorUtil.criar(db, {
        nome: `${perfil} de teste`,
        email: `${crypto.randomUUID()}@fechadin.test`,
        senha: "senha-de-teste-123",
        perfil_id: await obterPerfil(perfil),
        sobreposicoes,
    });
    const token = await SessaoAdminUtil.criar(administrador.id);

    return {
        administrador_id: administrador.id,
        cabecalhos: { origin: env.ADMIN_URL, cookie: `${SessaoAdminUtil.COOKIE_SESSAO}=${token}` },
    };
};
