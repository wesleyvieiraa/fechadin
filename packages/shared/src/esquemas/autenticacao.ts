import { z } from "zod";

import { CanalCodigo } from "../enums/canal-codigo";
import { extrairDigitos } from "../telefone";

/** Celular ou fixo com DDD; sai do schema só com os dígitos. */
export const esquemaWhatsapp = z
    .string()
    .transform(extrairDigitos)
    .pipe(z.string().regex(/^[1-9]{2}(9\d{8}|[2-5]\d{7})$/, "Informe o WhatsApp com DDD."));

export const esquemaSenhaNova = z
    .string()
    .min(8, "Use 8 caracteres ou mais na senha.")
    .max(200, "Use até 200 caracteres na senha.");

const esquemaCodigo = z.string().regex(/^\d{6}$/, "Informe os 6 dígitos do código.");

export const esquemaLogin = z.object({
    email: z.email("Informe um e-mail válido."),
    senha: z.string().min(1, "Informe a senha."),
});

export type DadosLogin = z.infer<typeof esquemaLogin>;

/** A senha da conta confirma a exclusão. */
export const esquemaExcluirConta = esquemaLogin.pick({ senha: true });

export type DadosExcluirConta = z.infer<typeof esquemaExcluirConta>;

export const esquemaPedidoCodigo = z.object({ whatsapp: esquemaWhatsapp });

export type DadosPedidoCodigo = z.infer<typeof esquemaPedidoCodigo>;

export const esquemaLoginWhatsapp = z.object({ whatsapp: esquemaWhatsapp, codigo: esquemaCodigo });

export type DadosLoginWhatsapp = z.infer<typeof esquemaLoginWhatsapp>;

const esquemaDestinoEmail = z.object({
    canal: z.literal(CanalCodigo.EMAIL),
    email: z.email("Informe um e-mail válido."),
});
const esquemaDestinoWhatsapp = z.object({ canal: z.literal(CanalCodigo.WHATSAPP), whatsapp: esquemaWhatsapp });

export const esquemaPedidoCodigoSenha = z.discriminatedUnion("canal", [esquemaDestinoEmail, esquemaDestinoWhatsapp]);

export type DadosPedidoCodigoSenha = z.infer<typeof esquemaPedidoCodigoSenha>;

const camposSenhaNova = { codigo: esquemaCodigo, senha: esquemaSenhaNova };

export const esquemaRedefinirSenha = z.discriminatedUnion("canal", [
    esquemaDestinoEmail.extend(camposSenhaNova),
    esquemaDestinoWhatsapp.extend(camposSenhaNova),
]);

export type DadosRedefinirSenha = z.infer<typeof esquemaRedefinirSenha>;
