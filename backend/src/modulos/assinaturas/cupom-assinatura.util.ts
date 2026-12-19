import {
    calcularDesconto,
    type CicloAssinatura,
    type CupomAssinatura,
    type DadosConsultaCupom,
    descreverCupom,
    type DescontoCupom,
    extrairDiaBrasilia,
    formatarDia,
    NOMES_CICLO_ASSINATURA,
    normalizarCodigoCupom,
    type PreviaCupom,
} from "@fechadin/shared";
import { eq } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { cupomUsos, cupons } from "../../db/schema";
import { provedorPagamento } from "../../integracoes/pagamentos/pagamentos.fabrica";
import { ErroApi } from "../../utils/erros";
import type { CupomGravado } from "../cupons/cupom.util";
import type { AssinaturaEmpresa, VersaoPlano } from "./assinatura.util";
import * as AssinaturaUtil from "./assinatura.util";

type PlanoCobrado = { versao: Pick<VersaoPlano, "plano_id" | "plano_nome">; ciclo: CicloAssinatura };

/** Valor com o desconto, nunca abaixo do mínimo que o provedor cobra. */
export const aplicarDesconto = (valorCentavos: number, desconto: DescontoCupom): number => {
    const minimo = Math.min(valorCentavos, provedorPagamento.valor_minimo_centavos);

    return Math.max(minimo, valorCentavos - calcularDesconto(valorCentavos, desconto));
};

/** Assinatura sem cupom. */
export const SEM_CUPOM = { cupom_id: null, cupom_faturas_restantes: null };

const aceita = (cupom: CupomGravado, { versao, ciclo }: PlanoCobrado): boolean => {
    const planoAceito = cupom.plano_ids.length === 0 || cupom.plano_ids.includes(versao.plano_id);

    return planoAceito && (cupom.ciclo === null || cupom.ciclo === ciclo);
};

const buscarPorCodigo = async (transacao: Db | Transacao, codigo: string, travar: boolean) => {
    const consulta = transacao
        .select()
        .from(cupons)
        .where(eq(cupons.codigo, normalizarCodigoCupom(codigo)));
    const [cupom] = travar ? await consulta.for("update") : await consulta;

    return cupom;
};

/**
 * Cupom que a empresa pode usar no plano e ciclo escolhidos; lança 422 com o motivo. O que já está na assinatura
 * não conta de novo no limite nem como uso repetido.
 */
export const buscarUtilizavel = async (
    transacao: Db | Transacao,
    assinatura: AssinaturaEmpresa,
    codigo: string,
    plano: PlanoCobrado,
    { travar = false } = {},
): Promise<CupomGravado> => {
    const cupom = await buscarPorCodigo(transacao, codigo, travar);

    if (!cupom || !cupom.ativo) {
        throw new ErroApi(422, "Cupom não encontrado. Confira o código.");
    }

    if (!aceita(cupom, plano)) {
        throw new ErroApi(
            422,
            cupom.ciclo && cupom.ciclo !== plano.ciclo
                ? `Este cupom vale só no plano ${NOMES_CICLO_ASSINATURA[cupom.ciclo].toLowerCase()}.`
                : `Este cupom não vale para o plano ${plano.versao.plano_nome}.`,
        );
    }

    if (assinatura.cupom_id === cupom.id) {
        return cupom;
    }

    if (cupom.valido_ate !== null && cupom.valido_ate < extrairDiaBrasilia(new Date())) {
        throw new ErroApi(422, `Este cupom venceu em ${formatarDia(`${cupom.valido_ate}T12:00:00-03:00`)}.`);
    }

    const usos = await transacao
        .select({ empresa_id: cupomUsos.empresa_id })
        .from(cupomUsos)
        .where(eq(cupomUsos.cupom_id, cupom.id));

    if (usos.some(({ empresa_id }) => empresa_id === assinatura.empresa_id)) {
        throw new ErroApi(422, "Você já usou este cupom.");
    }

    if (cupom.limite_usos !== null && usos.length >= cupom.limite_usos) {
        throw new ErroApi(422, "Este cupom já atingiu o limite de usos.");
    }

    return cupom;
};

/** Põe o cupom na assinatura e conta o uso; o mesmo cupom de novo não muda nada. */
export const aplicar = async (transacao: Transacao, assinatura: AssinaturaEmpresa, cupom: CupomGravado) => {
    if (assinatura.cupom_id === cupom.id) {
        return assinatura;
    }

    await transacao
        .insert(cupomUsos)
        .values({ cupom_id: cupom.id, empresa_id: assinatura.empresa_id })
        .onConflictDoNothing();

    return AssinaturaUtil.atualizar(transacao, assinatura.id, {
        cupom_id: cupom.id,
        cupom_faturas_restantes: cupom.quantidade_faturas,
    });
};

const buscarDaAssinatura = async (transacao: Db | Transacao, assinatura: AssinaturaEmpresa) => {
    if (!assinatura.cupom_id || assinatura.cupom_faturas_restantes === 0) {
        return null;
    }

    const [cupom] = await transacao.select().from(cupons).where(eq(cupons.id, assinatura.cupom_id));

    return cupom ?? null;
};

/** Desconto que vale para o plano e ciclo cobrados; `null` sem cupom ou quando ele não aceita esse plano. */
export const obterDesconto = async (
    transacao: Db | Transacao,
    assinatura: AssinaturaEmpresa,
    plano: PlanoCobrado,
): Promise<DescontoCupom | null> => {
    const cupom = await buscarDaAssinatura(transacao, assinatura);

    return cupom && aceita(cupom, plano) ? cupom : null;
};

/** O que a tela da assinatura mostra do cupom. */
export const descrever = async (
    transacao: Db | Transacao,
    assinatura: AssinaturaEmpresa,
): Promise<CupomAssinatura | null> => {
    const cupom = await buscarDaAssinatura(transacao, assinatura);

    if (!cupom) {
        return null;
    }

    return {
        codigo: cupom.codigo,
        descricao: descreverCupom(cupom),
        faturas_restantes: assinatura.cupom_faturas_restantes,
    };
};

/**
 * Conta uma fatura paga com desconto. Devolve `true` quando foi a última: a recorrência precisa voltar ao preço
 * cheio.
 */
export const consumirFatura = async (transacao: Transacao, assinatura: AssinaturaEmpresa): Promise<boolean> => {
    if (!assinatura.cupom_id || assinatura.cupom_faturas_restantes === null) {
        return false;
    }

    const restantes = Math.max(0, assinatura.cupom_faturas_restantes - 1);

    await AssinaturaUtil.atualizar(
        transacao,
        assinatura.id,
        restantes === 0 ? SEM_CUPOM : { cupom_faturas_restantes: restantes },
    );

    return restantes === 0;
};

/** Valor do ciclo sem e com o cupom, sem gravar nada; lança 422 quando o cupom não serve para a empresa. */
export const consultar = async (empresaId: string, { codigo, plano_id, ciclo }: DadosConsultaCupom) => {
    return db.transaction(async (transacao): Promise<PreviaCupom> => {
        const assinatura = await AssinaturaUtil.travar(transacao, empresaId);

        if (!assinatura) {
            throw new Error("Empresa sem assinatura.");
        }

        const versao = await AssinaturaUtil.buscarVersaoContratavel(transacao, assinatura, plano_id);
        const cupom = await buscarUtilizavel(transacao, assinatura, codigo, { versao, ciclo });
        const { valor_centavos: valorCheio } = AssinaturaUtil.montarCobranca(versao, ciclo);

        return {
            codigo: cupom.codigo,
            descricao: descreverCupom(cupom),
            valor_cheio_centavos: valorCheio,
            valor_centavos: aplicarDesconto(valorCheio, cupom),
        };
    });
};
