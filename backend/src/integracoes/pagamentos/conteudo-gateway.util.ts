export const OCULTO = "[oculto]";

/** Campos guardados como vieram. O que não está aqui nem em `FINAIS_VISIVEIS` é trocado por `OCULTO`. */
const CAMPOS_VISIVEIS = new Set([
    "billingType",
    "clientPaymentDate",
    "code",
    "confirmedDate",
    "creditCardBrand",
    "creditDate",
    "customer",
    "cycle",
    "dateCreated",
    "deleted",
    "discount",
    "dueDate",
    "endDate",
    "estimatedCreditDate",
    "event",
    "expirationDate",
    "externalReference",
    "hasMore",
    "id",
    "installment",
    "installmentNumber",
    "interestValue",
    "invoiceNumber",
    "limit",
    "netValue",
    "nextDueDate",
    "notificationDisabled",
    "object",
    "offset",
    "originalDueDate",
    "originalValue",
    "paymentDate",
    "status",
    "subscription",
    "totalCount",
    "type",
    "updatePendingPayments",
    "value",
]);

/** Quantos caracteres do fim continuam legíveis. */
const FINAIS_VISIVEIS: Record<string, number> = {
    cpfCnpj: 2,
    creditCardNumber: 4,
    mobilePhone: 4,
    phone: 4,
};

/** Textos livres: ficam, sem sequências de números nem e-mails. */
const CAMPOS_TEXTO = new Set(["description"]);

const limparTexto = (texto: string): string => {
    return texto.replace(/[^\s@]+@[^\s@]+/g, OCULTO).replace(/\d[\d.\-/ ]{3,}\d/g, OCULTO);
};

const limparValor = (campo: string, valor: unknown): unknown => {
    if (valor === null || valor === undefined || valor === "") {
        return valor;
    }

    const texto = String(valor);
    const finais = FINAIS_VISIVEIS[campo];

    if (finais) {
        return `***${texto.slice(-finais)}`;
    }

    if (CAMPOS_TEXTO.has(campo)) {
        return limparTexto(texto);
    }

    return CAMPOS_VISIVEIS.has(campo) ? valor : OCULTO;
};

/** Cópia do conteúdo com a mesma estrutura e só os valores liberados; campo desconhecido sai oculto. */
export const ocultarDados = (conteudo: unknown, campo = ""): unknown => {
    if (Array.isArray(conteudo)) {
        return conteudo.map((item) => ocultarDados(item, campo));
    }

    if (conteudo !== null && typeof conteudo === "object") {
        return Object.fromEntries(
            Object.entries(conteudo).map(([chave, valor]) => [chave, ocultarDados(valor, chave)]),
        );
    }

    return limparValor(campo, conteudo);
};
