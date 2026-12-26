import { createTransport } from "nodemailer";

import type { ProvedorEmail } from "./email";

const PORTA_TLS_DIRETO = 465;
const TEMPO_LIMITE_MS = 10_000;

export type ConfiguracaoSmtp = {
    host: string;
    porta: number;
    usuario: string;
    senha: string;
    remetente: string;
};

/** Só códigos: a mensagem original do servidor pode trazer o endereço do destinatário. */
const descreverFalha = (erro: unknown) => {
    const { code, responseCode } = erro as { code?: string; responseCode?: number };

    return ["Falha no envio por SMTP", code, responseCode].filter(Boolean).join(" ");
};

/** Conecta com TLS obrigatório (direto na 465, STARTTLS nas demais portas). */
export const criarProvedorSmtp = ({ host, porta, usuario, senha, remetente }: ConfiguracaoSmtp): ProvedorEmail => {
    const transporte = createTransport({
        host,
        port: porta,
        secure: porta === PORTA_TLS_DIRETO,
        requireTLS: true,
        auth: { user: usuario, pass: senha },
        connectionTimeout: TEMPO_LIMITE_MS,
        greetingTimeout: TEMPO_LIMITE_MS,
        socketTimeout: TEMPO_LIMITE_MS,
    });

    return {
        enviar: async ({ para, assunto, texto, html, imagens }) => {
            try {
                await transporte.sendMail({
                    from: remetente,
                    to: para,
                    subject: assunto,
                    text: texto,
                    html,
                    attachments: imagens.map(({ cid, nome, conteudo }) => ({
                        cid,
                        filename: nome,
                        content: conteudo,
                        contentDisposition: "inline",
                    })),
                });
            } catch (erro) {
                throw new Error(descreverFalha(erro), { cause: erro });
            }
        },
    };
};
