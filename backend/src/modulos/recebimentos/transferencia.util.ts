import {
    type DadosTransferencia,
    type FiltrosTransferencias,
    type ListaTransferencias,
    StatusContaPagamento,
    StatusTransferencia,
} from "@fechadin/shared";
import { and, desc, eq } from "drizzle-orm";
import { validate as ehUuid } from "uuid";

import { db } from "../../db/conexao";
import { transferencias } from "../../db/schema";
import { ErroRecebimento } from "../../integracoes/pagamentos/subcontas";
import { provedorSubcontas } from "../../integracoes/pagamentos/subcontas.fabrica";
import { ErroApi } from "../../utils/erros";
import { paginar } from "../../utils/paginacao";
import type { ContaPagamento } from "./conta-pagamento.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";

const atualizar = async (transferenciaId: string, dados: Partial<typeof transferencias.$inferInsert>) => {
    await db.update(transferencias).set(dados).where(eq(transferencias.id, transferenciaId));
};

/**
 * Grava o pedido antes de chamar o provedor: repetir o mesmo `pedido_id` não transfere de novo. Sem resposta, a
 * transferência continua pendente até o aviso, porque o dinheiro pode ter saído.
 */
export const solicitar = async (empresaId: string, dados: Omit<DadosTransferencia, "senha">) => {
    const conta = await ContaPagamentoUtil.exigir(db, empresaId);

    if (conta.status !== StatusContaPagamento.APROVADA) {
        throw new ErroApi(422, "Sua conta de recebimento ainda não foi aprovada.");
    }

    const [pedido] = await db
        .insert(transferencias)
        .values({ empresa_id: empresaId, ...dados })
        .onConflictDoNothing()
        .returning({ id: transferencias.id });

    if (!pedido) {
        return;
    }

    try {
        const { id, status } = await provedorSubcontas.transferir(ContaPagamentoUtil.obterChave(conta), {
            referencia: pedido.id,
            valor_centavos: dados.valor_centavos,
            tipo_chave: dados.tipo_chave,
            chave_pix: dados.chave_pix,
        });

        await atualizar(pedido.id, { provedor_transferencia_id: id, status });
    } catch (erro) {
        if (erro instanceof ErroRecebimento) {
            await atualizar(pedido.id, { status: StatusTransferencia.FALHOU });
        }

        throw erro;
    }
};

export const listar = async (empresaId: string, filtros: FiltrosTransferencias): Promise<ListaTransferencias> => {
    const consulta = db
        .select({
            id: transferencias.id,
            valor_centavos: transferencias.valor_centavos,
            tipo_chave: transferencias.tipo_chave,
            chave_pix: transferencias.chave_pix,
            status: transferencias.status,
            criado_em: transferencias.criado_em,
        })
        .from(transferencias)
        .where(eq(transferencias.empresa_id, empresaId))
        .orderBy(desc(transferencias.criado_em), desc(transferencias.id))
        .$dynamic();
    const pagina = await paginar(consulta, filtros);

    return {
        ...pagina,
        data: pagina.data.map((transferencia) => ({
            ...transferencia,
            criado_em: transferencia.criado_em.toISOString(),
        })),
    };
};

/** Consulta no provedor a transferência do aviso e grava o estado atual dela. */
export const registrarAviso = async (conta: ContaPagamento, transferenciaId: string, referencia: string | null) => {
    if (!referencia || !ehUuid(referencia)) {
        return;
    }

    const { id, status } = await provedorSubcontas.consultarTransferencia(
        ContaPagamentoUtil.obterChave(conta),
        transferenciaId,
    );

    await db
        .update(transferencias)
        .set({ provedor_transferencia_id: id, status })
        .where(and(eq(transferencias.id, referencia), eq(transferencias.empresa_id, conta.empresa_id)));
};

/** Atualiza as que estão em andamento, para quando o aviso não chega. */
export const sincronizarPendentes = async (conta: ContaPagamento) => {
    const pendentes = await db
        .select({ id: transferencias.id, provedor_id: transferencias.provedor_transferencia_id })
        .from(transferencias)
        .where(
            and(
                eq(transferencias.empresa_id, conta.empresa_id),
                eq(transferencias.status, StatusTransferencia.PENDENTE),
            ),
        );

    for (const { id, provedor_id } of pendentes) {
        if (provedor_id) {
            await registrarAviso(conta, provedor_id, id);
        }
    }
};
