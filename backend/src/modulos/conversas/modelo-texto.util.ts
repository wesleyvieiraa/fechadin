import { formatarNumeroOrcamento } from "@fechadin/shared";

import { env } from "../../config/env";

export const MAXIMO_ALTERACOES_DIA = 5;

export const LIMITE_DIARIO = `Você já mudou o modelo ${MAXIMO_ALTERACOES_DIA} vezes hoje por aqui. Amanhã dá para mudar de novo, ou mude agora em ${env.APP_URL}/ajustes.`;

export const PEDIR_LOGO = "Me mande a imagem do logo para eu trocar.";

export const LOGO_PERDIDO = "Não tenho mais a imagem do logo. Mande de novo?";

export const JA_ASSIM = "Seu modelo já está assim, não precisei mudar nada.";

export const MANTIDO = "Certo, deixei o modelo como estava.";

/** Proposta das mudanças, com as falas antes; termina no pedido de confirmação. */
export const montarProposta = (falas: string[], mudancas: string[], temOrcamento: boolean): string => {
    const pergunta =
        "Deseja aplicar nos próximos orçamentos? Responda *1* para aplicar, *não* para deixar como está ou diga o que mudar.";

    return [
        ...falas,
        `*Mudanças no seu modelo*\n${mudancas.map((linha) => `- ${linha}`).join("\n")}`,
        temOrcamento ? `${pergunta} Depois eu volto ao seu orçamento.` : pergunta,
    ].join("\n\n");
};

export const SALVO = "Pronto, salvei. Seus próximos orçamentos já saem assim.";

export const montarOfertaRefazer = (numero: number): string => {
    return `Quer que eu refaça o orçamento ${formatarNumeroOrcamento(numero)} com o modelo novo? Responda *1* para refazer. O link anterior deixa de valer.`;
};
