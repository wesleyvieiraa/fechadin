import type { AvisoSubconta } from "../../integracoes/pagamentos/subcontas";
import * as TempoRealUtil from "../../tempo-real/tempo-real.util";
import { complementarContexto } from "../../utils/contexto-execucao";
import * as OrcamentosJobs from "../orcamentos/orcamentos.jobs";
import type { PagamentoRegistrado } from "./cobranca.util";
import * as CobrancaUtil from "./cobranca.util";
import * as ContaPagamentoUtil from "./conta-pagamento.util";
import * as TransferenciaUtil from "./transferencia.util";

/** Avisa a empresa da mudança; `null` não faz nada. */
export const avisarPagamento = async (registrado: PagamentoRegistrado | null) => {
    if (!registrado) {
        return;
    }

    await OrcamentosJobs.enfileirarAviso(registrado);
    TempoRealUtil.emitirParaEmpresa(registrado.empresa_id, "pagamento.recebido", {
        orcamento_id: registrado.orcamento_id,
    });
};

/** Aplica o aviso de uma conta de recebimento; repetir não tem efeito de novo. */
export const processarAviso = async (contaPagamentoId: string, aviso: AvisoSubconta) => {
    const conta = await ContaPagamentoUtil.buscarPorId(contaPagamentoId);

    if (!conta) {
        return;
    }

    complementarContexto({ empresa_id: conta.empresa_id });

    if (aviso.assunto === "cobranca") {
        await avisarPagamento(await CobrancaUtil.registrarAviso(conta, aviso.cobranca_id));
    } else if (aviso.assunto === "transferencia") {
        await TransferenciaUtil.registrarAviso(conta, aviso.transferencia_id, aviso.referencia);
    } else {
        await ContaPagamentoUtil.sincronizar(conta);
    }

    TempoRealUtil.emitirParaEmpresa(conta.empresa_id, "recebimento.atualizado");
};
