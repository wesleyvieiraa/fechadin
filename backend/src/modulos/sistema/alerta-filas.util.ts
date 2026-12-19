import { NOMES_FILA, type NomeFila, TipoNotificacaoAdmin } from "@fechadin/shared";

import * as NotificacaoAdminUtil from "../notificacoes-admin/notificacao-admin.util";
import * as FilaUtil from "./fila.util";

/** Acima deste total na lista de falhas, o admin é avisado e o `/health` mostra alerta. */
export const LIMITE_FALHAS = 10;

/** Espera máxima de um job pronto para rodar antes do alerta. */
export const ESPERA_MAXIMA_MINUTOS = 5;

const MILISSEGUNDOS_POR_MINUTO = 60 * 1000;

/** Hora UTC no formato `2026-12-18T13`, usada na chave para repetir o alerta no máximo uma vez por hora. */
const extrairHora = (agora: Date) => agora.toISOString().slice(0, 13);

/** Alertas devidos para o estado das filas; função pura, sem gravar nada. */
export const montarAlertas = (falhas: number, esperas: Record<NomeFila, number>, agora: Date) => {
    const hora = extrairHora(agora);
    const alertaFalhas =
        falhas > LIMITE_FALHAS
            ? [
                  {
                      tipo: TipoNotificacaoAdmin.FILA_FALHAS,
                      chave: `${TipoNotificacaoAdmin.FILA_FALHAS}:${hora}`,
                      titulo: "Fila de falhas acima do limite",
                      mensagem: `${falhas} jobs esgotaram as tentativas; o limite é ${LIMITE_FALHAS}. Veja em Sistema → Falhas.`,
                      dados: {},
                  },
              ]
            : [];
    const alertasEspera = NOMES_FILA.filter(
        (fila) => esperas[fila] > ESPERA_MAXIMA_MINUTOS * MILISSEGUNDOS_POR_MINUTO,
    ).map((fila) => ({
        tipo: TipoNotificacaoAdmin.FILA_PARADA,
        chave: `${TipoNotificacaoAdmin.FILA_PARADA}:${fila}:${hora}`,
        titulo: `Fila ${fila} parada`,
        mensagem: `Há job esperando há ${Math.floor(esperas[fila] / MILISSEGUNDOS_POR_MINUTO)} min na fila ${fila}; o limite é ${ESPERA_MAXIMA_MINUTOS} min. Confira se o worker está rodando.`,
        dados: { fila },
    }));

    return [...alertaFalhas, ...alertasEspera];
};

/**
 * Confere a fila de falhas e a espera dos jobs e registra os alertas no sino do admin (e no Telegram). O mesmo
 * alerta sai no máximo uma vez por hora. Devolve as notificações criadas.
 */
export const verificar = async (agora = new Date()) => {
    const [falhas, esperas] = await Promise.all([FilaUtil.contarFalhas(), FilaUtil.medirEsperas(agora.getTime())]);

    return NotificacaoAdminUtil.registrar(montarAlertas(falhas, esperas, agora));
};
