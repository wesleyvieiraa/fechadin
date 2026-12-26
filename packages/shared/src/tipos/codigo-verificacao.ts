/** Resposta do pedido de código; o mesmo campo vem no erro 429 de quem pediu antes da hora. */
export type EsperaCodigo = {
    /** Segundos até o servidor aceitar outro pedido para o mesmo destino. */
    aguardar_segundos: number;
};

/** Resposta de `POST /web/redefinir-senha/conferir`; o token vale para uma troca de senha. */
export type CodigoSenhaConferido = {
    token: string;
};
