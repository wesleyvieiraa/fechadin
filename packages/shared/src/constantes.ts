export const NOME_PRODUTO = "FechaDin";

export const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp"] as const;
export const TAMANHO_MAXIMO_LOGO_BYTES = 10 * 1024 * 1024;

export const TAMANHO_MAXIMO_TABELA_BYTES = 10 * 1024 * 1024;
export const MAXIMO_ITENS_IMPORTACAO = 1000;

export const TIPOS_ANEXO_ATENDIMENTO = ["image/png", "image/jpeg", "image/webp"] as const;
export const TAMANHO_MAXIMO_ANEXO_ATENDIMENTO_BYTES = 5 * 1024 * 1024;
export const MAXIMO_ANEXOS_ATENDIMENTO = 3;

/** Traços do símbolo da marca, para um `viewBox` de 48x48. */
export const SIMBOLO_MARCA = {
    folha: "M36 12v-1a6 6 0 0 0-6-6H12a6 6 0 0 0-6 6v26a6 6 0 0 0 6 6h18a6 6 0 0 0 6-6v-7.5",
    picote: "M12 14.5h18",
    visto: "M14.5 26.5l8.5 8.5L43 13",
} as const;

export const TAMANHO_CODIGO = 6;

/** Menor valor que o provedor de pagamento aceita cobrar. */
export const VALOR_MINIMO_COBRANCA_CENTAVOS = 500;

/** Fica dentro de `/web` porque o cookie de sessão só vai para esse caminho. */
export const CAMINHO_TEMPO_REAL = "/web/tempo-real";

/** Do admin; fica dentro de `/admin` porque o cookie da sessão do admin só vai para esse caminho. */
export const CAMINHO_TEMPO_REAL_ADMIN = "/admin/tempo-real";
