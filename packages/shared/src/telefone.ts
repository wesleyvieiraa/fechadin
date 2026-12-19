const CODIGO_BRASIL = "55";

export const extrairDigitos = (texto: string): string => texto.replace(/\D/g, "");

/** Número nacional com DDD e nono dígito. */
export const ehCelular = (telefone: string): boolean => /^\d{2}9\d{8}$/.test(extrairDigitos(telefone));

/** Número nacional digitado na tela no formato internacional só com dígitos: "(42) 99999-1234" → "5542999991234". */
export const montarWaId = (telefone: string): string => `${CODIGO_BRASIL}${extrairDigitos(telefone)}`;

/** Põe o nono dígito no celular brasileiro que o WhatsApp entregou sem ele; os outros números voltam iguais. */
export const normalizarWaId = (waId: string): string => waId.replace(/^(55\d{2})([6-9]\d{7})$/, "$19$2");

/** Máscara progressiva do número nacional, usada enquanto a pessoa digita. */
export const aplicarMascaraTelefone = (texto: string): string => {
    const digitos = extrairDigitos(texto).slice(0, 11);
    const tamanhoPrefixo = digitos.length > 10 ? 5 : 4;
    const prefixo = digitos.slice(2, 2 + tamanhoPrefixo);
    const sufixo = digitos.slice(2 + tamanhoPrefixo);

    if (digitos.length <= 2) {
        return digitos;
    }

    return `(${digitos.slice(0, 2)}) ${prefixo}${sufixo ? `-${sufixo}` : ""}`;
};

/** "5542999991234" → "(42) 99999-1234". */
export const formatarWaId = (waId: string): string => aplicarMascaraTelefone(waId.slice(CODIGO_BRASIL.length));

/** Link que abre a conversa com o texto pronto; sem um celular, o WhatsApp pergunta para quem mandar. */
export const montarLinkWhatsapp = (telefone: string | null, texto: string): string => {
    const destino = telefone && ehCelular(telefone) ? montarWaId(telefone) : "";

    return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
};

const DIGITOS_VISIVEIS_FIM = 4;

/**
 * Telefone com o meio escondido, para log: "5542999991234" → "+55 42 9****-1234". Número estrangeiro mostra só os
 * dois primeiros e os quatro últimos dígitos.
 */
export const mascararTelefone = (telefone: string): string => {
    const digitos = extrairDigitos(telefone);
    const nacional = digitos.length >= 12 && digitos.startsWith(CODIGO_BRASIL) ? digitos.slice(2) : digitos;

    if (nacional.length === 10 || nacional.length === 11) {
        const numero = nacional.slice(2);
        const prefixo = numero.slice(0, -DIGITOS_VISIVEIS_FIM);

        return `+${CODIGO_BRASIL} ${nacional.slice(0, 2)} ${prefixo[0]}${"*".repeat(prefixo.length - 1)}-${numero.slice(-DIGITOS_VISIVEIS_FIM)}`;
    }

    if (digitos.length <= DIGITOS_VISIVEIS_FIM + 2) {
        return "*".repeat(digitos.length);
    }

    return `+${digitos.slice(0, 2)}${"*".repeat(digitos.length - DIGITOS_VISIVEIS_FIM - 2)}${digitos.slice(-DIGITOS_VISIVEIS_FIM)}`;
};

/**
 * Celulares e fixos brasileiros, com ou sem +55, parênteses, espaço e hífen. Não pega números colados em letras,
 * dígitos ou hífen, para não alcançar trechos de ids.
 */
const PADRAO_TELEFONE = /(?<![\w-])(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}(?![\w-])/g;

/** Troca, num texto livre, cada telefone pela versão mascarada. */
export const mascararTelefonesNoTexto = (texto: string): string => {
    return texto.replace(PADRAO_TELEFONE, (trecho) => mascararTelefone(trecho));
};
