const PESOS_CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const TAMANHO_CPF = 11;
const TAMANHO_CNPJ = 14;

/** Remove a pontuação e deixa as letras do CNPJ alfanumérico em maiúsculas. */
export const limparDocumento = (texto: string): string => texto.replace(/[^0-9a-z]/gi, "").toUpperCase();

const calcularDigito = (valores: number[], pesos: number[]): number => {
    const soma = valores.reduce((total, valor, i) => total + valor * pesos[i]!, 0);
    const resto = soma % 11;

    return resto < 2 ? 0 : 11 - resto;
};

const validarCpf = (documento: string): boolean => {
    if (!/^\d{11}$/.test(documento) || /^(\d)\1+$/.test(documento)) {
        return false;
    }

    const digitos = [...documento].map(Number);
    const primeiro = calcularDigito(digitos.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const segundo = calcularDigito(digitos.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);

    return documento.endsWith(`${primeiro}${segundo}`);
};

/** No CNPJ alfanumérico, cada caractere vale o código ASCII menos 48; os dois verificadores são números. */
const validarCnpj = (documento: string): boolean => {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(documento) || /^(\d)\1+$/.test(documento)) {
        return false;
    }

    const valores = [...documento].map((caractere) => caractere.charCodeAt(0) - 48);
    const primeiro = calcularDigito(valores.slice(0, 12), PESOS_CNPJ.slice(1));
    const segundo = calcularDigito(valores.slice(0, 13), PESOS_CNPJ);

    return documento.endsWith(`${primeiro}${segundo}`);
};

/** Confere os dígitos verificadores de um CPF ou CNPJ (numérico ou alfanumérico), com ou sem pontuação. */
export const validarDocumento = (texto: string): boolean => {
    const documento = limparDocumento(texto);

    return validarCpf(documento) || validarCnpj(documento);
};

/** Máscara progressiva: CPF até 11 dígitos; CNPJ quando passa disso ou tem letra. */
export const aplicarMascaraDocumento = (texto: string): string => {
    const documento = limparDocumento(texto).slice(0, TAMANHO_CNPJ);
    const cpf = documento.length <= TAMANHO_CPF && /^\d*$/.test(documento);

    return cpf
        ? documento
              .replace(/^(\d{3})(\d)/, "$1.$2")
              .replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2")
              .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2")
        : documento
              .replace(/^(.{2})(.)/, "$1.$2")
              .replace(/^(.{6})(.)/, "$1.$2")
              .replace(/^(.{10})(.)/, "$1/$2")
              .replace(/^(.{15})(.)/, "$1-$2");
};
