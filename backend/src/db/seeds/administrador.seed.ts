import { eq } from "drizzle-orm";
import { toString as gerarQrCode } from "qrcode";
import { z } from "zod";

import { env } from "../../config/env";
import * as AdministradorUtil from "../../modulos/autenticacao-admin/administrador.util";
import * as Codigo2faUtil from "../../modulos/autenticacao-admin/codigo-2fa.util";
import { db } from "../conexao";
import { administradores, perfisAcesso } from "../schema";

const esquemaAdministradorSeed = z.object({
    nome: z.string().min(1, "ADMIN_SEED_NOME: informe o nome."),
    email: z.email("ADMIN_SEED_EMAIL: informe um e-mail válido."),
    senha: z.string().min(12, "ADMIN_SEED_SENHA: use 12 caracteres ou mais."),
});

const escrever = (texto: string) => process.stdout.write(`${texto}\n`);

/** Cria o primeiro administrador e mostra o QR Code do 2FA; não faz nada se já houver algum. */
export const semearAdministrador = async () => {
    const [existente] = await db.select({ id: administradores.id }).from(administradores).limit(1);

    if (existente) {
        escrever("Administrador: já existe, nada a fazer.");

        return;
    }

    const dados = esquemaAdministradorSeed.safeParse({
        nome: env.ADMIN_SEED_NOME ?? "",
        email: env.ADMIN_SEED_EMAIL ?? "",
        senha: env.ADMIN_SEED_SENHA ?? "",
    });

    if (!dados.success) {
        throw new Error(dados.error.issues.map((problema) => problema.message).join("\n"));
    }

    const [perfil] = await db
        .select({ id: perfisAcesso.id })
        .from(perfisAcesso)
        .where(eq(perfisAcesso.acesso_total, true));
    const { administrador, segredo_2fa } = await AdministradorUtil.criar(db, {
        ...dados.data,
        perfil_id: perfil!.id,
    });
    const url2fa = Codigo2faUtil.montarUrl(segredo_2fa, administrador.email);

    escrever(`Administrador criado: ${administrador.email}`);
    escrever("Leia o QR Code no aplicativo autenticador agora. Ele não aparece de novo.");
    escrever(await gerarQrCode(url2fa, { type: "terminal", small: true }));
    escrever(`Chave para digitar à mão: ${segredo_2fa}`);
};
