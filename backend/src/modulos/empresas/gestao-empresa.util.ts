import type {
    AcaoAuditoria,
    AdministradorLogado,
    DadosFuncionalidadesEmpresa,
    EmpresaDetalhada,
} from "@fechadin/shared";

import { db, type Transacao } from "../../db/conexao";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import type { MudancaAuditada } from "../assinaturas/gestao-assinatura.util";
import * as AuditoriaUtil from "../auditorias/auditoria.util";
import * as EmpresaFuncionalidadeUtil from "../planos/empresa-funcionalidade.util";
import * as EmpresaDetalheUtil from "./empresa-detalhe.util";
import * as EmpresaUtil from "./empresa.util";

type AcaoSuporte = {
    administrador: AdministradorLogado;
    ip: string;
    acao: AcaoAuditoria;
    mudar: (transacao: Transacao, empresaId: string) => Promise<MudancaAuditada>;
};

/** Roda a ação com a auditoria na mesma transação, avisa a plataforma do cliente e devolve como ele ficou. */
export const executar = async (
    empresaId: string,
    { administrador, ip, acao, mudar }: AcaoSuporte,
): Promise<EmpresaDetalhada> => {
    await db.transaction(async (transacao) => {
        const { antes, depois } = await mudar(transacao, empresaId);

        await AuditoriaUtil.registrar(transacao, {
            administrador_id: administrador.id,
            acao,
            entidade: "empresas",
            entidade_id: empresaId,
            antes,
            depois,
            ip,
        });
    });
    TempoRealUtil.emitirParaEmpresa(empresaId, "assinatura.atualizada", { empresa_id: empresaId });
    TempoRealUtil.emitirParaAdmin("painel.atualizado");

    return EmpresaDetalheUtil.buscar(empresaId, administrador.permissoes);
};

/** Troca o que o cliente tem de diferente do plano; lança 404 quando ele não existe. */
export const definirFuncionalidades = async (
    transacao: Transacao,
    empresaId: string,
    dados: DadosFuncionalidadesEmpresa,
): Promise<MudancaAuditada> => {
    await EmpresaUtil.buscar(empresaId);

    const antes = await EmpresaFuncionalidadeUtil.buscar(transacao, empresaId);

    await EmpresaFuncionalidadeUtil.salvar(transacao, empresaId, dados);

    return { antes, depois: dados };
};
