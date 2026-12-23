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
    "gera",
    "gere",
    "pode gerar",
    "pode mandar",
    "pode fazer",
    "manda",
    "isso",
    "isso ai",
    "isso mesmo",
    "beleza",
    "blz",
    "joia",
    "perfeito",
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

/** Número de uma opção quando ele é a mensagem inteira; `null` em outro texto. */
export const identificarNumero = (texto: string): number | null => {
    const digito = /^([1-9])[.!)]?$/.exec(texto.trim())?.[1];

    return digito ? Number(digito) : null;
};

/** Diz se a resposta pode sair sem esperar outras mensagens. */
export const ehImediato = (texto: string, etapa: EtapaConversa): boolean => {
    const comando = identificar(texto);
    const responde = comando === "confirmar" || identificarNumero(texto) !== null;

    return responde ? etapa !== EtapaConversa.LIVRE : comando !== null;
};
