import { type EmpresaDetalhada, PapelUsuario, PermissaoAdmin } from "@fechadin/shared";
import { and, eq } from "drizzle-orm";

import { db } from "../../db/conexao";
import { assinaturas, usuarios } from "../../db/schema";
import * as AssinaturaUtil from "../assinaturas/assinatura.util";
import * as ConsultaAssinaturaUtil from "../assinaturas/consulta-assinatura.util";
import * as GestaoAssinaturaUtil from "../assinaturas/gestao-assinatura.util";
import * as EmpresaFuncionalidadeUtil from "../planos/empresa-funcionalidade.util";
import * as PlanoVersaoUtil from "../planos/plano-versao.util";
import * as EmpresaUtil from "./empresa.util";

/** Cliente com a assinatura e o uso; os preços só saem para quem pode ver valores. Lança 404 quando não existe. */
export const buscar = async (empresaId: string, permissoes: PermissaoAdmin[]): Promise<EmpresaDetalhada> => {
    const { teste_termina_em, criado_em, ...empresa } = await EmpresaUtil.buscar(empresaId);
    const [[registro], [dono], consulta, sobreposicoes] = await Promise.all([
        db.select().from(assinaturas).where(eq(assinaturas.empresa_id, empresaId)),
        db
            .select({ nome: usuarios.nome })
            .from(usuarios)
            .where(and(eq(usuarios.empresa_id, empresaId), eq(usuarios.papel, PapelUsuario.DONO))),
        ConsultaAssinaturaUtil.buscar(empresaId),
        EmpresaFuncionalidadeUtil.buscar(db, empresaId),
    ]);
    const assinatura = registro!;
    const { plano, mudanca } = consulta;
    const [versao, condicoes] = await Promise.all([
        AssinaturaUtil.buscarVersao(db, assinatura.plano_versao_id),
        PlanoVersaoUtil.buscarCondicoes(db, [assinatura.plano_versao_id]),
    ]);

    return {
        ...empresa,
        teste_termina_em: teste_termina_em?.toISOString() ?? null,
        criado_em: criado_em.toISOString(),
        nome_dono: dono!.nome,
        documento: consulta.documento,
        assinatura: {
            status: consulta.status,
            plano: {
                id: plano.id,
                nome: plano.nome,
                gratuito: versao.preco_centavos === 0,
                orcamentos_por_dia: plano.orcamentos_por_dia,
                orcamentos_por_mes: plano.orcamentos_por_mes,
                funcionalidades: plano.funcionalidades,
            },
            ciclo: consulta.ciclo,
            acesso_ate: consulta.acesso_ate,
            bloqueio_em: consulta.bloqueio_em,
            renova: consulta.renova,
            cancelada_em: consulta.cancelada_em,
            cortesia: consulta.cortesia,
            bloqueio_manual: consulta.bloqueio_manual,
            uso: consulta.uso,
            cota_extra: consulta.cota_extra,
            cupom: consulta.cupom,
            mudanca: mudanca && {
                plano_id: mudanca.plano_id,
                plano_nome: mudanca.plano_nome,
                ciclo: mudanca.ciclo,
                vale_em: mudanca.vale_em,
            },
        },
        condicoes_plano: condicoes.get(versao.id)!,
        sobreposicoes,
        valores: permissoes.includes(PermissaoAdmin.ASSINATURA_VALORES)
            ? {
                  preco_plano_centavos: versao.preco_centavos,
                  preco_personalizado_centavos: assinatura.preco_personalizado_centavos,
              }
            : null,
        pode_trocar_plano: GestaoAssinaturaUtil.podeTrocarPlano(assinatura),
        pode_definir_preco: GestaoAssinaturaUtil.podeDefinirPreco(assinatura, versao, mudanca),
    };
};
