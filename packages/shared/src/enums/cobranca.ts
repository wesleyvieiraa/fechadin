export const MetodoPagamento = {
    PIX: "pix",
    BOLETO: "boleto",
    CARTAO: "cartao",
} as const;

export type MetodoPagamento = (typeof MetodoPagamento)[keyof typeof MetodoPagamento];

export const NOMES_METODO_PAGAMENTO: Record<MetodoPagamento, string> = {
    pix: "Pix",
    boleto: "Boleto",
    cartao: "Cartão de crédito",
};

/** Como o valor da etapa é definido; `restante` é o que sobra do total depois das outras. */
export const TipoValorEtapa = {
    PERCENTUAL: "percentual",
    VALOR: "valor",
    RESTANTE: "restante",
} as const;

export type TipoValorEtapa = (typeof TipoValorEtapa)[keyof typeof TipoValorEtapa];

/** Quem fica com a taxa do meio de pagamento. */
export const ResponsavelTaxa = {
    EMPRESA: "empresa",
    CLIENTE: "cliente",
} as const;

export type ResponsavelTaxa = (typeof ResponsavelTaxa)[keyof typeof ResponsavelTaxa];

export const StatusCobranca = {
    PENDENTE: "pendente",
    PAGA: "paga",
    ESTORNADA: "estornada",
} as const;

export type StatusCobranca = (typeof StatusCobranca)[keyof typeof StatusCobranca];

export const StatusContaPagamento = {
    /** Faltam documentos ou dados do titular. */
    PENDENTE: "pendente",
    EM_ANALISE: "em_analise",
    APROVADA: "aprovada",
    RECUSADA: "recusada",
} as const;

export type StatusContaPagamento = (typeof StatusContaPagamento)[keyof typeof StatusContaPagamento];

export const StatusTransferencia = {
    PENDENTE: "pendente",
    CONCLUIDA: "concluida",
    FALHOU: "falhou",
} as const;

export type StatusTransferencia = (typeof StatusTransferencia)[keyof typeof StatusTransferencia];

export const TipoChavePix = {
    CPF: "cpf",
    CNPJ: "cnpj",
    EMAIL: "email",
    TELEFONE: "telefone",
    ALEATORIA: "aleatoria",
} as const;

export type TipoChavePix = (typeof TipoChavePix)[keyof typeof TipoChavePix];

export const NOMES_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
    cpf: "CPF",
    cnpj: "CNPJ",
    email: "E-mail",
    telefone: "Celular",
    aleatoria: "Chave aleatória",
};

export const TipoEmpresaConta = {
    MEI: "mei",
    LIMITADA: "limitada",
    INDIVIDUAL: "individual",
    ASSOCIACAO: "associacao",
} as const;

export type TipoEmpresaConta = (typeof TipoEmpresaConta)[keyof typeof TipoEmpresaConta];

export const NOMES_TIPO_EMPRESA_CONTA: Record<TipoEmpresaConta, string> = {
    mei: "MEI",
    limitada: "Limitada (LTDA)",
    individual: "Empresário individual",
    associacao: "Associação",
};
