import {
    type Assinatura,
    extrairDiaBrasilia,
    LimiteFuncionalidade,
    type MudancaPlano,
    obterInicioDoDiaBrasilia,
    obterInicioDoMesBrasilia,
    StatusAssinatura,
} from "@fechadin/shared";
import { and, count, eq, gte } from "drizzle-orm";

import { db } from "../../db/conexao";
import { assinaturas, empresas, orcamentos } from "../../db/schema";
import * as FuncionalidadeUtil from "../planos/funcionalidade.util";
import * as AssinaturaUtil from "./assinatura.util";
import * as CupomAssinaturaUtil from "./cupom-assinatura.util";
import * as FaturaUtil from "./fatura.util";

const contarOrcamentos = async (empresaId: string, inicio: Date): Promise<number> => {
    const [uso] = await db
        .select({ quantidade: count() })
        .from(orcamentos)
        .where(and(eq(orcamentos.empresa_id, empresaId), gte(orcamentos.criado_em, inicio)));

    return uso!.quantidade;
};

const montarMudanca = async (assinatura: AssinaturaUtil.AssinaturaEmpresa): Promise<MudancaPlano | null> => {
    if (!assinatura.proxima_plano_versao_id || !assinatura.proximo_ciclo) {
        return null;
    }

    const versao = await AssinaturaUtil.buscarVersaoDaEmpresa(db, assinatura, assinatura.proxima_plano_versao_id);

    return {
        plano_id: versao.plano_id,
        plano_nome: versao.plano_nome,
        ciclo: assinatura.proximo_ciclo,
        preco_centavos: versao.preco_centavos,
        vale_em: assinatura.mudanca_em?.toISOString() ?? null,
    };
};

/** Plano, prazos, uso da cota e o que está em aberto. */
export const buscar = async (empresaId: string): Promise<Assinatura> => {
    const agora = new Date();
    const [registro] = await db
        .select({
            assinatura: assinaturas,
            documento: empresas.documento,
            cupom_cadastro: empresas.cupom_cadastro,
            endereco_empresa: {
                cep: empresas.cep,
                logradouro: empresas.logradouro,
                numero: empresas.numero,
                complemento: empresas.complemento,
                bairro: empresas.bairro,
                cidade: empresas.cidade,
                uf: empresas.uf,
            },
        })
        .from(assinaturas)
        .innerJoin(empresas, eq(empresas.id, assinaturas.empresa_id))
        .where(eq(assinaturas.empresa_id, empresaId));

    if (!registro) {
        throw new Error("Empresa sem assinatura.");
    }

    const { assinatura, documento, cupom_cadastro, endereco_empresa } = registro;
    const [versao, condicoes, mudanca, hoje, mes, pendentes, cupom] = await Promise.all([
        AssinaturaUtil.buscarVersaoDaEmpresa(db, assinatura),
        FuncionalidadeUtil.buscarCondicoes(db, empresaId),
        montarMudanca(assinatura),
        contarOrcamentos(empresaId, obterInicioDoDiaBrasilia(extrairDiaBrasilia(agora))),
        contarOrcamentos(empresaId, obterInicioDoMesBrasilia(agora)),
        FaturaUtil.listarPendentesDaTela(empresaId),
        CupomAssinaturaUtil.descrever(db, assinatura),
    ]);
    const { funcionalidades, ...limites } = condicoes;
    const fimAcesso = AssinaturaUtil.obterFimAcesso(assinatura);
    const semBloqueio = !fimAcesso || assinatura.cancelada_em !== null || assinatura.cortesia;

    return {
        status: assinatura.status,
        plano: {
            id: versao.plano_id,
            nome: versao.plano_nome,
            preco_centavos: versao.preco_centavos,
            orcamentos_por_dia: limites[LimiteFuncionalidade.ORCAMENTOS_POR_DIA],
            orcamentos_por_mes: limites[LimiteFuncionalidade.ORCAMENTOS_POR_MES],
            funcionalidades,
        },
        ciclo: assinatura.ciclo,
        acesso_ate: fimAcesso?.toISOString() ?? null,
        bloqueio_em:
            semBloqueio || assinatura.status === StatusAssinatura.BLOQUEADA
                ? null
                : AssinaturaUtil.calcularBloqueio(fimAcesso).toISOString(),
        renova: assinatura.provedor_assinatura_id !== null,
        cartao: assinatura.cartao_final
            ? { bandeira: assinatura.cartao_bandeira ?? "", final: assinatura.cartao_final }
            : null,
        cancelada_em: assinatura.cancelada_em?.toISOString() ?? null,
        preco_personalizado: assinatura.preco_personalizado_centavos !== null,
        cortesia: assinatura.cortesia,
        bloqueio_manual: assinatura.bloqueio_manual_em !== null,
        mudanca,
        uso: { hoje, mes },
        cota_extra: assinatura.cota_extra,
        faturas_pendentes: pendentes,
        documento,
        endereco_cobranca: assinatura.endereco_cobranca ?? endereco_empresa,
        cupom,
        cupom_sugerido: cupom ? null : cupom_cadastro,
    };
};
