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

const RECUSAS = ["nao", "n", "nao quero", "nao precisa", "deixa assim", "deixa como esta", "deixa como estava"];

export type Comando = "pronto" | "confirmar" | "cancelar";

const ORDINAIS = ["primeiro", "segundo", "terceiro", "quarto", "quinto"];
const ESCOLHA = new RegExp(
    `^(?:(?:(?:so|somente|apenas|gera|gere|gerar) ){0,2}o (?:numero |orcamento )?)?(?<qual>[1-9]|${ORDINAIS.join("|")})$`,
);

/** Texto sem acento, pontuação e maiúsculas, para comparar com uma lista. */
export const limpar = (texto: string) => {
    return texto
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[.!,*")]/g, "")
        .trim();
};

/** Comando escrito na mensagem inteira, sem diferenciar maiúscula, acento e pontuação; `null` em outro texto. */
export const identificar = (texto: string): Comando | null => {
    const limpo = limpar(texto);

    if (PRONTO.includes(limpo)) {
        return "pronto";
    }

    if (CONFIRMACOES.includes(limpo)) {
        return "confirmar";
    }

    return CANCELAMENTOS.includes(limpo) ? "cancelar" : null;
};

/** Número em "só o 2", "o segundo" ou "2", quando é a mensagem inteira. O "1" sozinho é confirmação e devolve `null`. */
export const identificarEscolha = (texto: string): number | null => {
    const limpo = limpar(texto);
    const qual = ESCOLHA.exec(limpo)?.groups?.qual;

    if (!qual || limpo === "1") {
        return null;
    }

    return Number(qual) || ORDINAIS.indexOf(qual) + 1;
};

/** Diz se a mensagem inteira é uma recusa ao que foi proposto. */
export const ehRecusa = (texto: string): boolean => {
    return RECUSAS.includes(limpar(texto)) || identificar(texto) === "cancelar";
};

/** Diz se a resposta pode sair sem esperar outras mensagens. */
export const ehImediato = (texto: string, etapa: EtapaConversa): boolean => {
    if (etapa === EtapaConversa.AGUARDANDO_MODELO && ehRecusa(texto)) {
        return true;
    }

    const comando = identificar(texto);
    const responde = comando === "confirmar" || identificarEscolha(texto) !== null;

    return responde ? etapa !== EtapaConversa.LIVRE : comando !== null;
};
