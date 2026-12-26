import type { CicloAssinatura } from "../enums/ciclo-assinatura";
import type { StatusFatura, TipoFatura } from "../enums/fatura";
import type { StatusAssinatura } from "../enums/status-assinatura";
import type { CupomAssinatura } from "./cupom";
import type { PlanoPublico } from "./plano";

export type Fatura = {
    id: string;
    tipo: TipoFatura;
    status: StatusFatura;
    descricao: string;
    valor_centavos: number;
    /** Dia do calendário, "2026-12-16". */
    vencimento: string;
    pago_em: string | null;
    url_pagamento: string;
};

/** Plano que entra no lugar do atual. */
export type MudancaPlano = {
    plano_id: string;
    plano_nome: string;
    ciclo: CicloAssinatura;
    preco_centavos: number;
    /** `null` quando a mudança espera o pagamento da primeira fatura. */
    vale_em: string | null;
};

export type Assinatura = {
    status: StatusAssinatura;
    /** Condições da versão assinada, com o preço mensal cobrado desta empresa. */
    plano: Omit<PlanoPublico, "mais_vendido">;
    /** O preço do plano foi dado só para esta empresa. */
    preco_personalizado: boolean;
    ciclo: CicloAssinatura;
    /** Último instante pago, de teste ou de cortesia; `null` sem prazo. */
    acesso_ate: string | null;
    /** Quando a geração para, se nada for pago. */
    bloqueio_em: string | null;
    /** Há cobrança recorrente contratada. */
    renova: boolean;
    cancelada_em: string | null;
    /** Plano pago sem cobrança, dado pelo suporte; com prazo, ele fica em `acesso_ate`. */
    cortesia: boolean;
    /** Bloqueada pelo suporte: pagar não libera. */
    bloqueio_manual: boolean;
    mudanca: MudancaPlano | null;
    uso: { hoje: number; mes: number };
    cota_extra: number;
    faturas_pendentes: Fatura[];
    /** CPF ou CNPJ da empresa, sugerido para a cobrança. */
    documento: string | null;
    /** Desconto aplicado na assinatura; `null` sem cupom. */
    cupom: CupomAssinatura | null;
    /** Código trazido pelo link do cadastro, para preencher a contratação. */
    cupom_sugerido: string | null;
};

export type SimulacaoTroca = {
    /** Vale assim que for paga; senão, só em `vale_em`. */
    imediata: boolean;
    /** Zero quando não há nada a pagar agora. */
    valor_centavos: number;
    vale_em: string | null;
    /** Próxima fatura recorrente, já no plano novo. */
    proximo_vencimento: string;
    proximo_valor_centavos: number;
};
