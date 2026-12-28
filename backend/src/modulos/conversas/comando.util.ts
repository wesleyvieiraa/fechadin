import { EtapaConversa } from "@fechadin/shared";

const PRONTO = ["pronto", "pronta", "e isso", "so isso", "terminei"];
const CONFIRMACOES = [
    "1",
    "quero",
    "claro",
    "com certeza",
    "pode",
    "pode ser",
    "pode aplicar",
    "aplica",
    "aplicar",
    "bora",
    "vai",
    "faz",
    "manda ver",
    "fechou",
    "fechado",
    "show",
    "top",
    "otimo",
    "ficou bom",
    "ficou otimo",
    "gostei",
    "exato",
    "correto",
    "combinado",
    "tudo certo",
    "esta certo",
    "certinho",
    "ta bom",
    "ta otimo",
    "confirma",
    "confirmar",
    "👌",
    "✅",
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

const RECUSAS = [
    "nao",
    "n",
    "nao quero",
    "nao precisa",
    "melhor nao",
    "agora nao",
    "ainda nao",
    "nao pode",
    "deixa",
    "deixa quieto",
    "deixa assim",
    "deixa como esta",
    "deixa como estava",
];

/** Palavras que acompanham um "sim" ou um "não" sem mudar o que ele quer dizer. */
const ACOMPANHAMENTOS = [
    "por favor",
    "por gentileza",
    "pfv",
    "pf",
    "obrigado",
    "obrigada",
    "eu ja disse que",
    "ja disse que",
    "entao",
    "ai",
    "ja",
    "agora",
    "pra mim",
    "para mim",
    "pronto",
    "o orcamento",
    "orcamento",
    "o pdf",
    "pdf",
    "esse",
    "ele",
];

/** Só o que não pode ser sobre o PDF: "ficou ótimo" ou "ok" não aceitam a oferta. */
const ACEITES_CATALOGO = [
    "sim",
    "s",
    "quero",
    "quero sim",
    "claro",
    "com certeza",
    "pode",
    "pode sim",
    "pode guardar",
    "pode guardar tudo",
    "pode salvar",
    "pode salvar tudo",
    "guarda",
    "guarda tudo",
    "guarde",
    "guardar",
    "salva",
    "salva tudo",
    "salvar",
    "deixa salvo",
    "deixa guardado",
    "isso",
    "isso mesmo",
    "bora",
];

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

/** Mensagem formada só por `frases`, ao menos uma, e pelos acompanhamentos. As maiores casam antes. */
const montarPadrao = (frases: string[], acompanhamentos = ACOMPANHAMENTOS): RegExp => {
    const juntar = (lista: string[]) => [...lista].sort((frase, outra) => outra.length - frase.length).join("|");
    const extras = juntar(acompanhamentos);

    return new RegExp(`^(?:(?:${extras}) )*(?:${juntar(frases)})(?: (?:${juntar([...frases, ...acompanhamentos])}))*$`);
};

const PADRAO_CONFIRMACAO = montarPadrao(CONFIRMACOES);
const PADRAO_RECUSA = montarPadrao(RECUSAS);
const PADRAO_ACEITE_CATALOGO = montarPadrao(ACEITES_CATALOGO, [
    "por favor",
    "por gentileza",
    "pfv",
    "obrigado",
    "obrigada",
]);

/** Tira também os sinais que sobram do `limpar` e o tom de pele dos emojis. */
const simplificar = (texto: string) => {
    return limpar(texto)
        .replace(/[?;:\n-]/g, " ")
        .replace(/\p{Emoji_Modifier}|\uFE0F/gu, "")
        .replace(/\s+/g, " ")
        .trim();
};

/** Comando escrito na mensagem inteira, sem diferenciar maiúscula, acento e pontuação; `null` em outro texto. */
export const identificar = (texto: string): Comando | null => {
    const limpo = limpar(texto);

    if (PRONTO.includes(limpo)) {
        return "pronto";
    }

    if (PADRAO_CONFIRMACAO.test(simplificar(texto))) {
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
    return PADRAO_RECUSA.test(simplificar(texto)) || identificar(texto) === "cancelar";
};

/** Diz se a mensagem inteira aceita guardar no catálogo tudo o que foi oferecido. */
export const ehAceiteCatalogo = (texto: string): boolean => PADRAO_ACEITE_CATALOGO.test(simplificar(texto));

/** Acima disto, a mensagem pode ser o começo de um pedido, mandado em partes. */
const MAXIMO_RESPOSTA_CURTA = 100;

/** Diz se a mensagem, sem arquivo nem link, é curta e chegou enquanto o sistema esperava uma resposta. */
export const ehRespostaCurta = (texto: string, etapa: EtapaConversa): boolean => {
    return etapa !== EtapaConversa.LIVRE && texto.length > 0 && texto.length <= MAXIMO_RESPOSTA_CURTA;
};

/** Diz se a resposta pode sair sem esperar outras mensagens. */
export const ehImediato = (texto: string, etapa: EtapaConversa): boolean => {
    if (etapa === EtapaConversa.AGUARDANDO_MODELO && ehRecusa(texto)) {
        return true;
    }

    if (etapa === EtapaConversa.AGUARDANDO_CATALOGO && (ehRecusa(texto) || ehAceiteCatalogo(texto))) {
        return true;
    }

    const comando = identificar(texto);
    const responde = comando === "confirmar" || identificarEscolha(texto) !== null;

    return responde ? etapa !== EtapaConversa.LIVRE : comando !== null;
};
