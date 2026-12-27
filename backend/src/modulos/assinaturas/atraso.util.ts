import { extrairDiaBrasilia, somarDias, StatusAssinatura, TipoFatura } from "@fechadin/shared";
import { and, eq, isNotNull, lte, notInArray, or, sql } from "drizzle-orm";

import { env } from "../../config/env";
import { db, type Transacao } from "../../db/conexao";
import { assinaturas, faturas } from "../../db/schema";
import * as AssinaturaUtil from "./assinatura.util";
import * as AssinaturaEventoUtil from "./assinatura-evento.util";
import * as FaturaUtil from "./fatura.util";
import * as RenovacaoUtil from "./renovacao.util";

/** Status novo que a empresa precisa saber. */
export type AvisoAssinatura = typeof StatusAssinatura.EM_ATRASO | typeof StatusAssinatura.BLOQUEADA;

const SEM_COBRANCA: StatusAssinatura[] = [StatusAssinatura.BLOQUEADA, StatusAssinatura.CANCELADA];

/** Empresas com prazo vencido ou com fatura em aberto além da tolerância. */
export const listarVencidas = async (agora = new Date()): Promise<string[]> => {
    const limiteFatura = somarDias(extrairDiaBrasilia(agora), -env.PAGAMENTO_CARENCIA_DIAS - 1);
    const registros = await db
        .selectDistinct({ empresa_id: assinaturas.empresa_id })
        .from(assinaturas)
        .leftJoin(
            faturas,
            and(
                eq(faturas.empresa_id, assinaturas.empresa_id),
                eq(faturas.status, "pendente"),
                lte(faturas.vencimento, limiteFatura),
            ),
        )
        .where(
            or(
                isNotNull(faturas.id),
                lte(assinaturas.mudanca_em, agora),
                and(
                    notInArray(assinaturas.status, SEM_COBRANCA),
                    sql`case
                        when ${assinaturas.cortesia} then ${assinaturas.cortesia_termina_em}
                        else coalesce(${assinaturas.periodo_termina_em}, ${assinaturas.teste_termina_em})
                    end <= ${agora.toISOString()}`,
                ),
            ),
        );

    return registros.map(({ empresa_id }) => empresa_id);
};

/** Cancela o que ficou em aberto além da tolerância, para a dívida não crescer com o acesso parado. */
const encerrarFaturasVencidas = async (
    transacao: Transacao,
    assinatura: AssinaturaUtil.AssinaturaEmpresa,
    hoje: string,
) => {
    const pendentes = await FaturaUtil.listarPendentes(transacao, assinatura.empresa_id);
    const vencidas = pendentes.filter(({ vencimento }) => somarDias(vencimento, env.PAGAMENTO_CARENCIA_DIAS) < hoje);

    await FaturaUtil.cancelarAvulsas(
        transacao,
        vencidas.filter(({ tipo }) => tipo !== TipoFatura.ASSINATURA),
    );

    if (!vencidas.some(({ tipo }) => tipo === TipoFatura.ASSINATURA) || AssinaturaUtil.temPeriodoPago(assinatura)) {
        return assinatura;
    }

    const encerrada = await RenovacaoUtil.encerrar(transacao, assinatura);

    return AssinaturaUtil.atualizar(transacao, encerrada.id, AssinaturaUtil.SEM_MUDANCA);
};

/** O débito no cartão sai durante o dia do vencimento: até ele terminar, não há atraso. */
const esperaDebito = (
    { provedor_cartao_token, provedor_assinatura_id }: AssinaturaUtil.AssinaturaEmpresa,
    fimAcesso: Date,
    hoje: string,
): boolean => {
    return (
        provedor_cartao_token !== null &&
        provedor_assinatura_id !== null &&
        RenovacaoUtil.obterProximoVencimento(fimAcesso) === hoje
    );
};

/** Aplica a mudança marcada, o atraso, o bloqueio ou o fim do cancelamento; devolve o aviso a mandar. */
export const verificar = async (
    transacao: Transacao,
    empresaId: string,
    agora = new Date(),
): Promise<AvisoAssinatura | null> => {
    const original = await AssinaturaUtil.travar(transacao, empresaId);

    if (!original) {
        return null;
    }

    let assinatura = await encerrarFaturasVencidas(transacao, original, extrairDiaBrasilia(agora));

    if (assinatura.proxima_plano_versao_id && assinatura.mudanca_em && assinatura.mudanca_em <= agora) {
        assinatura = await AssinaturaUtil.atualizar(transacao, assinatura.id, {
            ...AssinaturaUtil.SEM_MUDANCA,
            ...(await AssinaturaUtil.montarVersaoEmVigor(transacao, assinatura, assinatura.proxima_plano_versao_id)),
            ciclo: assinatura.proximo_ciclo!,
        });
    }

    const fimAcesso = AssinaturaUtil.obterFimAcesso(assinatura);

    if (!fimAcesso || fimAcesso > agora || SEM_COBRANCA.includes(assinatura.status)) {
        return null;
    }

    if (assinatura.cancelada_em || assinatura.cortesia) {
        await AssinaturaUtil.mudarParaGratuito(transacao, assinatura);

        return null;
    }

    if (esperaDebito(assinatura, fimAcesso, extrairDiaBrasilia(agora))) {
        return null;
    }

    const status =
        AssinaturaUtil.calcularBloqueio(fimAcesso) <= agora ? StatusAssinatura.BLOQUEADA : StatusAssinatura.EM_ATRASO;

    if (status === assinatura.status) {
        return null;
    }

    await AssinaturaEventoUtil.registrarFimTeste(transacao, assinatura);
    await AssinaturaUtil.atualizar(transacao, assinatura.id, { status });

    return status;
};
