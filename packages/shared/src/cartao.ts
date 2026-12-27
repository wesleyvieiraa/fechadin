import { extrairDiaBrasilia } from "./datas";
import { extrairDigitos } from "./telefone";

const MAXIMO_DIGITOS_CARTAO = 19;

/** Confere o tamanho e o dígito verificador (Luhn). */
export const validarNumeroCartao = (texto: string): boolean => {
    const digitos = extrairDigitos(texto);

    if (!/^\d{13,19}$/.test(digitos) || /^(\d)\1+$/.test(digitos)) {
        return false;
    }

    const soma = [...digitos].reverse().reduce((total, digito, i) => {
        const valor = i % 2 === 1 ? Number(digito) * 2 : Number(digito);

        return total + (valor > 9 ? valor - 9 : valor);
    }, 0);

    return soma % 10 === 0;
};

/** "4539 6560 4839 2220"; no American Express, "3471 756966 23141". */
export const aplicarMascaraCartao = (texto: string): string => {
    const digitos = extrairDigitos(texto).slice(0, MAXIMO_DIGITOS_CARTAO);

    return /^3[47]/.test(digitos)
        ? digitos
              .slice(0, 15)
              .replace(/^(\d{4})(\d)/, "$1 $2")
              .replace(/^(\d{4} \d{6})(\d)/, "$1 $2")
        : digitos.replace(/(\d{4})(?=\d)/g, "$1 ");
};

/** "12/30"; o ano com quatro dígitos, do preenchimento automático, vira dois. */
export const aplicarMascaraValidadeCartao = (texto: string): string => {
    const digitos = extrairDigitos(texto).replace(/^(\d{2})20(\d{2})$/, "$1$2");

    return digitos.slice(0, 4).replace(/^(\d{2})(\d)/, "$1/$2");
};

/** `true` até o último dia do mês impresso no cartão ("MM/AA"). */
export const validarValidadeCartao = (validade: string, agora = new Date()): boolean => {
    const partes = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(validade);

    return partes !== null && `20${partes[2]}-${partes[1]}` >= extrairDiaBrasilia(agora).slice(0, 7);
};
