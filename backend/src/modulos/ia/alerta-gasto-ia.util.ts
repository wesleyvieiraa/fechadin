import {
    extrairDiaBrasilia,
    formatarCentavos,
    type LimitesAlertaIa,
    obterInicioDoDiaBrasilia,
    obterInicioDoMesBrasilia,
    TipoNotificacaoAdmin,
} from "@fechadin/shared";
import { and, desc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { configuracoes, empresas, iaUsos } from "../../db/schema";
import * as ConfiguracaoUtil from "../configuracoes/configuracao.util";
import * as NotificacaoAdminUtil from "../notificacoes-admin/notificacao-admin.util";

const CENTAVOS_POR_REAL = 100;

const somaBrl = sql<number>`coalesce(sum(${iaUsos.custo_brl}), 0)`.mapWith(Number);

const emCentavos = (reais: number) => Math.round(reais * CENTAVOS_POR_REAL);

export const buscarLimites = async (transacao: Db | Transacao): Promise<LimitesAlertaIa> => {
    await ConfiguracaoUtil.buscar(transacao);

    const [limites] = await transacao
        .select({
            ia_limite_empresa_mes_centavos: configuracoes.ia_limite_empresa_mes_centavos,
            ia_limite_dia_centavos: configuracoes.ia_limite_dia_centavos,
        })
        .from(configuracoes);

    return limites!;
};

export const editarLimites = async (transacao: Transacao, limites: LimitesAlertaIa) => {
    const antes = await buscarLimites(transacao);

    await transacao.update(configuracoes).set(limites);

    return { antes, depois: await buscarLimites(transacao) };
};

/**
 * Confere o gasto de IA em R$ do mês por empresa e do dia no total (calendário de Brasília) contra os limites e
 * registra um alerta por empresa no mês e um por dia; o que já foi avisado não se repete. Devolve os alertas criados.
 */
export const verificar = async (agora = new Date()) => {
    const limites = await buscarLimites(db);
    const dia = extrairDiaBrasilia(agora);
    const mes = dia.slice(0, 7);
    const inicioMes = obterInicioDoMesBrasilia(agora);
    const inicioDia = obterInicioDoDiaBrasilia(dia);
    const limiteEmpresaReais = limites.ia_limite_empresa_mes_centavos / CENTAVOS_POR_REAL;

    const [acimaDoLimite, [totalDia]] = await Promise.all([
        db
            .select({ empresa_id: empresas.id, nome: empresas.nome, custo_brl: somaBrl })
            .from(iaUsos)
            .innerJoin(empresas, eq(empresas.id, iaUsos.empresa_id))
            .where(and(gte(iaUsos.criado_em, inicioMes), lt(iaUsos.criado_em, agora), isNotNull(iaUsos.custo_brl)))
            .groupBy(empresas.id, empresas.nome)
            .having(sql`sum(${iaUsos.custo_brl}) > ${limiteEmpresaReais}`)
            .orderBy(desc(somaBrl)),
        db
            .select({ custo_brl: somaBrl })
            .from(iaUsos)
            .where(and(gte(iaUsos.criado_em, inicioDia), lt(iaUsos.criado_em, agora))),
    ]);

    const alertasEmpresa = acimaDoLimite.map(({ empresa_id, nome, custo_brl }) => ({
        tipo: TipoNotificacaoAdmin.IA_GASTO_EMPRESA,
        chave: `${TipoNotificacaoAdmin.IA_GASTO_EMPRESA}:${empresa_id}:${mes}`,
        titulo: `${nome} passou do limite de IA no mês`,
        mensagem: `Gastou ${formatarCentavos(emCentavos(custo_brl))} em IA neste mês; o limite é ${formatarCentavos(limites.ia_limite_empresa_mes_centavos)}.`,
        dados: { empresa_id, mes },
    }));
    const custoDiaCentavos = emCentavos(totalDia!.custo_brl);
    const alertasDia =
        custoDiaCentavos > limites.ia_limite_dia_centavos
            ? [
                  {
                      tipo: TipoNotificacaoAdmin.IA_GASTO_DIARIO,
                      chave: `${TipoNotificacaoAdmin.IA_GASTO_DIARIO}:${dia}`,
                      titulo: "Gasto de IA do dia passou do limite",
                      mensagem: `Já são ${formatarCentavos(custoDiaCentavos)} hoje, somando todos os clientes; o limite é ${formatarCentavos(limites.ia_limite_dia_centavos)}.`,
                      dados: { dia },
                  },
              ]
            : [];

    return NotificacaoAdminUtil.registrar([...alertasDia, ...alertasEmpresa]);
};
