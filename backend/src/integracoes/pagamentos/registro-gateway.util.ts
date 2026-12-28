import type { OperacaoGateway } from "@fechadin/shared";

import { logger } from "../../config/logger";
import { db } from "../../db/conexao";
import { gatewayLogs } from "../../db/schema";
import { buscarContexto } from "../../utils/contexto-execucao";
import * as MonitoramentoUtil from "../monitoramento/monitoramento.util";
import { ocultarDados } from "./conteudo-gateway.util";

export type ChamadaGateway = {
    provedor: string;
    operacao: OperacaoGateway;
    provedor_cobranca_id: string | null;
    metodo: string;
    caminho: string;
    /** `null` quando não houve resposta. */
    status_http: number | null;
    duracao_ms: number | null;
    erro: string | null;
    enviado: unknown;
    recebido: unknown;
};

export type RegistrarChamada = (chamada: ChamadaGateway) => void;

const pendentes = new Set<Promise<void>>();

const gravar = async (chamada: ChamadaGateway) => {
    try {
        await db.insert(gatewayLogs).values({
            ...chamada,
            empresa_id: buscarContexto()?.empresa_id ?? null,
            enviado: ocultarDados(chamada.enviado) ?? null,
            recebido: ocultarDados(chamada.recebido) ?? null,
        });
    } catch (erro) {
        logger.error({ erro, operacao: chamada.operacao }, "Chamada ao provedor de pagamento não registrada.");
        MonitoramentoUtil.capturarErro(erro);
    }
};

/**
 * Grava a chamada sem fazer quem chama esperar e sem lançar erro. Usa conexão própria, então a linha fica mesmo que a
 * transação em curso seja desfeita; esperar por ela dentro da transação poderia esgotar as conexões.
 */
export const registrar: RegistrarChamada = (chamada) => {
    const gravacao = gravar(chamada).finally(() => pendentes.delete(gravacao));

    pendentes.add(gravacao);
};

/** Espera as gravações em andamento; use antes de encerrar o processo. */
export const aguardarPendentes = async () => {
    await Promise.all(pendentes);
};
