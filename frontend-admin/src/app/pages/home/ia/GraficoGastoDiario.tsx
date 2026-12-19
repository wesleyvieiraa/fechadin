import type { CustoIaPorDia } from "@fechadin/shared";

import GraficoBarras from "../../../components/GraficoBarras";
import * as IaUtils from "./IaUtils";

/** Gasto em US$ por dia, com o valor em R$ na dica e na tabela. */
export default function GraficoGastoDiario({ dias }: { dias: CustoIaPorDia[] }) {
    return (
        <GraficoBarras
            barras={dias.map((dia) => ({
                dia: dia.dia,
                valor: dia.custo_usd,
                detalhes: [IaUtils.formatarUsd(dia.custo_usd), IaUtils.formatarBrl(dia.custo_brl)],
            }))}
            colunas={["US$", "R$"]}
            formatarEixo={IaUtils.formatarUsdEixo}
            textoVazio="O mês ainda não começou."
        />
    );
}
