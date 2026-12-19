import { calcularMensalidade, StatusAssinatura, TipoEventoAssinatura } from "@fechadin/shared";

import type { Transacao } from "../../db/conexao";
import { assinaturaEventos } from "../../db/schema";
import * as AssinaturaUtil from "./assinatura.util";

const registrar = async (
    transacao: Transacao,
    assinatura: AssinaturaUtil.AssinaturaEmpresa,
    tipo: TipoEventoAssinatura,
) => {
    const versao = await AssinaturaUtil.buscarVersao(transacao, assinatura.plano_versao_id);
    const precoMensal = assinatura.preco_personalizado_centavos ?? versao.preco_centavos;

    await transacao.insert(assinaturaEventos).values({
        empresa_id: assinatura.empresa_id,
        tipo,
        mensalidade_centavos: assinatura.cortesia ? 0 : calcularMensalidade(precoMensal, assinatura.ciclo),
    });
};

/** Chame antes de tirar a assinatura do teste, pelo pagamento ou pelo atraso; fora do teste não faz nada. */
export const registrarFimTeste = async (transacao: Transacao, assinatura: AssinaturaUtil.AssinaturaEmpresa) => {
    if (assinatura.status === StatusAssinatura.EM_TESTE) {
        await registrar(transacao, assinatura, TipoEventoAssinatura.TESTE_TERMINOU);
    }
};

/** Só conta o cancelamento de quem já pagou algum período, sem cortesia. */
export const registrarCancelamento = async (transacao: Transacao, assinatura: AssinaturaUtil.AssinaturaEmpresa) => {
    if (assinatura.periodo_termina_em && !assinatura.cortesia) {
        await registrar(transacao, assinatura, TipoEventoAssinatura.CANCELADA);
    }
};

export const registrarReativacao = async (transacao: Transacao, assinatura: AssinaturaUtil.AssinaturaEmpresa) => {
    await registrar(transacao, assinatura, TipoEventoAssinatura.REATIVADA);
};
