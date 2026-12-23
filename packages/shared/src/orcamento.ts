import { extrairDiaBrasilia, obterInicioDoDiaBrasilia } from "./datas";
import { StatusOrcamento } from "./enums/status-orcamento";

/** Escrito à mão, e não tirado do schema do item, porque o schema usa `calcularValorItem`. */
type ContaItem = { quantidade: number; valor_unitario_centavos: number };

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

const FORMATADOR_QUANTIDADE = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

/** 123 → "Nº 0123". */
export const formatarNumeroOrcamento = (numero: number): string => `Nº ${String(numero).padStart(4, "0")}`;

/** "3,5 m²"; só o número quando não há unidade. */
export const formatarQuantidade = (quantidade: number, unidade: string): string => {
    return `${FORMATADOR_QUANTIDADE.format(quantidade)} ${unidade}`.trim();
};

/** Antes do desconto: quantidade em milésimos vezes o valor, em inteiros, com meio centavo arredondado para cima. */
export const calcularValorItem = ({ quantidade, valor_unitario_centavos }: ContaItem): number => {
    const milesimos = BigInt(Math.round(quantidade * 1000)) * BigInt(valor_unitario_centavos);

    return Number((milesimos + 500n) / 1000n);
};

/** Valor do item menos o desconto dele; nunca negativo. */
export const calcularTotalItem = ({
    desconto_centavos,
    ...item
}: ContaItem & { desconto_centavos?: number | null }): number => {
    return Math.max(0, calcularValorItem(item) - (desconto_centavos ?? 0));
};

/** Número digitado como "Nº 0123", "#123" ou "123"; `null` quando o texto é outra coisa. */
export const extrairNumeroOrcamento = (texto: string): number | null => {
    const digitos = /^(?:n[º°o]?\.?|#)?\s*(\d{1,9})$/i.exec(texto.trim())?.[1];

    return digitos ? Number(digitos) : null;
};

/** Aprovados pelo cliente, pagos ou não. */
export const STATUS_FECHADOS: StatusOrcamento[] = [
    StatusOrcamento.APROVADO,
    StatusOrcamento.PAGO_PARCIAL,
    StatusOrcamento.PAGO,
];

/** Aprovado pelo cliente, pago ou não. */
export const estaFechado = (status: StatusOrcamento): boolean => STATUS_FECHADOS.includes(status);

/** A validade só conta enquanto o cliente não aprovou. */
export const estaVencido = (status: StatusOrcamento, validoAte: string | Date, agora = new Date()): boolean => {
    return !estaFechado(status) && new Date(validoAte) < agora;
};

/** Aceita uma versão nova: nem fechado, nem com a validade passada. */
export const estaEditavel = (status: StatusOrcamento, validoAte: string | Date, agora = new Date()): boolean => {
    return !estaFechado(status) && !estaVencido(status, validoAte, agora);
};

/** Dias de calendário, em Brasília, entre a emissão e o último dia de validade. */
export const calcularDiasValidade = (emitidoEm: string, validoAte: string): number => {
    const [emissao, limite] = [emitidoEm, validoAte].map((data) =>
        obterInicioDoDiaBrasilia(extrairDiaBrasilia(new Date(data))).getTime(),
    ) as [number, number];

    return Math.round((limite - emissao) / MILISSEGUNDOS_POR_DIA);
};
