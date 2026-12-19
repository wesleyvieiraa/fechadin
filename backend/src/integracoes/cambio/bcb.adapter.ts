import { extrairDiaBrasilia } from "@fechadin/shared";
import { z } from "zod";

import type { ProvedorCambio } from "./cambio";

const URL_PTAX =
    "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)";
const TEMPO_LIMITE_MS = 20_000;
/** Cobre fim de semana, feriado prolongado e recesso. */
const DIAS_BUSCADOS = 10;
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

const esquemaResposta = z.object({
    value: z.array(z.object({ cotacaoVenda: z.number().positive(), dataHoraCotacao: z.string() })),
});

/** A API do Banco Central recebe a data como 'MM-DD-AAAA', entre aspas simples. */
const formatarData = (data: Date): string => {
    const [ano, mes, dia] = extrairDiaBrasilia(data).split("-");

    return `'${mes}-${dia}-${ano}'`;
};

/** API Olinda do Banco Central. */
export const provedorBcb: ProvedorCambio = {
    buscarDolar: async () => {
        const hoje = new Date();
        // Esta API recusa o espaço como "+", que é como o URLSearchParams escreve.
        const parametros = {
            "@dataInicial": formatarData(new Date(hoje.getTime() - DIAS_BUSCADOS * MILISSEGUNDOS_POR_DIA)),
            "@dataFinalCotacao": formatarData(hoje),
            $orderby: "dataHoraCotacao desc",
            $top: "1",
            $format: "json",
        };
        const consulta = Object.entries(parametros)
            .map(([nome, valor]) => `${nome}=${encodeURIComponent(valor)}`)
            .join("&");
        const resposta = await fetch(`${URL_PTAX}?${consulta}`, { signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });

        if (!resposta.ok) {
            throw new Error(`Banco Central respondeu ${resposta.status}.`);
        }

        const [cotacao] = esquemaResposta.parse(await resposta.json()).value;

        return cotacao ? { dia: cotacao.dataHoraCotacao.slice(0, 10), venda: cotacao.cotacaoVenda } : null;
    },
};
