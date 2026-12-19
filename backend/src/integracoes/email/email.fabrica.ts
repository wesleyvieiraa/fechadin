import { env } from "../../config/env";
import type { ProvedorEmail } from "./email";
import { provedorFalso, registrarEmArquivo } from "./email.falso";
import { criarProvedorSmtp } from "./smtp.adapter";

/** Sem servidor, usuário e senha preenchidos, nenhum e-mail sai de verdade. */
export const smtpConfigurado = Boolean(env.SMTP_HOST && env.SMTP_USUARIO && env.SMTP_SENHA);

const provedor = smtpConfigurado
    ? criarProvedorSmtp({
          host: env.SMTP_HOST,
          porta: env.SMTP_PORT,
          usuario: env.SMTP_USUARIO,
          senha: env.SMTP_SENHA,
          remetente: env.EMAIL_REMETENTE,
      })
    : provedorFalso;

/** Em desenvolvimento, todo e-mail também fica no arquivo local, com ou sem SMTP. */
export const provedorEmail: ProvedorEmail = {
    enviar: async (mensagem) => {
        if (env.NODE_ENV === "development") {
            await registrarEmArquivo(mensagem);
        }

        await provedor.enviar(mensagem);
    },
};
