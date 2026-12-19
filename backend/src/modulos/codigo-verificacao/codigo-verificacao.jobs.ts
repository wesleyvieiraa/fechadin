import type { Job } from "bullmq";

import { filaSaida } from "../../filas/filas";
import { provedorEmail } from "../../integracoes/email/email.fabrica";
import { montarCorpo } from "../../integracoes/email/email.layout";
import { TemplateWhatsapp } from "../../integracoes/whatsapp/whatsapp";
import { canalMensagem } from "../../integracoes/whatsapp/whatsapp.fabrica";
import { cifrar, decifrar } from "../../utils/seguranca";
import { VALIDADE_CODIGO_SEGUNDOS } from "./codigo-verificacao.util";

export const JOB_ENVIAR_CODIGO_WHATSAPP = "whatsapp.enviar_codigo";
export const JOB_ENVIAR_CODIGO_EMAIL = "email.enviar_codigo";

type DadosCodigoWhatsapp = { wa_id: string; codigo_cifrado: string };
type DadosCodigoEmail = { email: string; codigo_cifrado: string };

/** Enfileira o envio; o código vai cifrado porque os dados do job ficam legíveis no Redis. */
export const enfileirarCodigoWhatsapp = async (waId: string, codigo: string) => {
    const dados: DadosCodigoWhatsapp = { wa_id: waId, codigo_cifrado: cifrar(codigo) };

    await filaSaida.add(JOB_ENVIAR_CODIGO_WHATSAPP, dados);
};

/** Mesmo contrato de `enfileirarCodigoWhatsapp`, por e-mail. */
export const enfileirarCodigoEmail = async (email: string, codigo: string) => {
    const dados: DadosCodigoEmail = { email, codigo_cifrado: cifrar(codigo) };

    await filaSaida.add(JOB_ENVIAR_CODIGO_EMAIL, dados);
};

const estaVencido = (job: Job) => Date.now() - job.timestamp > VALIDADE_CODIGO_SEGUNDOS * 1000;

/** Código que já venceu na fila é descartado sem envio. */
export const processarCodigoWhatsapp = async (job: Job<DadosCodigoWhatsapp>) => {
    if (estaVencido(job)) {
        return;
    }

    await canalMensagem.enviarTemplate({
        wa_id: job.data.wa_id,
        template: TemplateWhatsapp.CODIGO_VERIFICACAO,
        parametros: [decifrar(job.data.codigo_cifrado)],
    });
};

/** Código que já venceu na fila é descartado sem envio. */
export const processarCodigoEmail = async (job: Job<DadosCodigoEmail>) => {
    if (estaVencido(job)) {
        return;
    }

    await provedorEmail.enviar({
        para: job.data.email,
        assunto: "Seu código para criar uma senha nova",
        ...montarCorpo({
            titulo: "Crie sua senha nova",
            destaque: decifrar(job.data.codigo_cifrado),
            paragrafos: [
                `Digite este código no FechaDin. Ele vale por ${VALIDADE_CODIGO_SEGUNDOS / 60} minutos.`,
                "Não pediu? Ignore este e-mail. Sua senha continua a mesma.",
            ],
        }),
    });
};
