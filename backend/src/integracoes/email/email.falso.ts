import { appendFile } from "node:fs/promises";

import type { MensagemEmail, ProvedorEmail } from "./email";

const ARQUIVO_EMAILS = "email-simulado.log";

/** E-mails "enviados" neste processo, para os testes conferirem. */
export const emailsEnviados: MensagemEmail[] = [];

/** Acrescenta o e-mail, em uma linha, num arquivo ignorado pelo git. */
export const registrarEmArquivo = async ({ para, assunto, texto }: MensagemEmail) => {
    const linha = [new Date().toISOString(), para, assunto, texto.replace(/\s+/g, " ")].join(" | ");

    await appendFile(ARQUIVO_EMAILS, `${linha}\n`);
};

export const provedorFalso: ProvedorEmail = {
    enviar: async (mensagem) => {
        emailsEnviados.push(mensagem);
    },
};
