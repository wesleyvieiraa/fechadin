import { EtapaConversa } from "@fechadin/shared";

const PRONTO = ["pronto", "pronta", "e isso", "so isso", "terminei"];
const CONFIRMACOES = [
    "1",
    "sim",
    "s",
    "ok",
    "okay",
    "confere",
    "confirmo",
    "confirmado",
    "gerar",
    "pode gerar",
    "pode mandar",
    "isso",
    "isso mesmo",
    "certo",
    "ta certo",
    "👍",
];
const CANCELAMENTOS = ["cancelar", "cancela", "descartar"];

export type Comando = "pronto" | "confirmar" | "cancelar";

/** Comando escrito na mensagem inteira, sem diferenciar maiúscula, acento e pontuação; `null` em outro texto. */
export const identificar = (texto: string): Comando | null => {
    const limpo = texto
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[.!,*"]/g, "")
        .trim();

    if (PRONTO.includes(limpo)) {
        return "pronto";
    }

    if (CONFIRMACOES.includes(limpo)) {
        return "confirmar";
    }

    return CANCELAMENTOS.includes(limpo) ? "cancelar" : null;
};

/** Diz se a resposta pode sair sem esperar outras mensagens. */
export const ehImediato = (texto: string, etapa: EtapaConversa): boolean => {
    const comando = identificar(texto);

    return comando === "confirmar" ? etapa !== EtapaConversa.LIVRE : comando !== null;
};
