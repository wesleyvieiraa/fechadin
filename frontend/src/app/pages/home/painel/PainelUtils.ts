import { formatarCentavos, type Painel } from "@fechadin/shared";

import * as Utils from "../../../utils/Utils";

/** Compara o fechado do mês com o do mês anterior. */
export const descreverFechado = (painel: Painel, agora: Date): { texto: string; subiu: boolean } => {
    const { fechado_centavos, fechado_mes_anterior_centavos } = painel;
    const mesAnterior = Utils.formatarNomeMes(agora, -1);
    const diferencaCentavos = fechado_centavos - fechado_mes_anterior_centavos;

    if (fechado_mes_anterior_centavos === 0) {
        return { texto: `Nada fechado em ${mesAnterior}`, subiu: false };
    }

    return diferencaCentavos > 0
        ? { texto: `${formatarCentavos(diferencaCentavos)} a mais que ${mesAnterior}`, subiu: true }
        : { texto: `Em ${mesAnterior} foram ${formatarCentavos(fechado_mes_anterior_centavos)}`, subiu: false };
};

export const descreverTaxa = ({ total_enviados, total_enviados_aprovados }: Painel): string => {
    return total_enviados > 0
        ? `${total_enviados_aprovados} de ${total_enviados} aprovados`
        : "Aparece com o primeiro envio";
};

export const descreverEnviados = ({ total_enviados, total_enviados_aprovados }: Painel): string => {
    const semAprovacao = total_enviados - total_enviados_aprovados;

    if (total_enviados === 0) {
        return "Nenhum envio ainda";
    }

    return semAprovacao > 0 ? `${semAprovacao} sem aprovação` : "Todos aprovados";
};
