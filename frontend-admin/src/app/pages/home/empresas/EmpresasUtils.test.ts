import type { EmpresaDetalhada } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as EmpresasUtils from "./EmpresasUtils";

const criarEmpresa = (
    assinatura: Partial<EmpresaDetalhada["assinatura"]>,
    personalizado: number | null = null,
): EmpresaDetalhada =>
    ({
        pode_alterar_teste: false,
        assinatura: {
            status: "ativa",
            plano: { gratuito: false },
            acesso_ate: "2099-01-01T02:59:59.999Z",
            bloqueio_em: null,
            cancelada_em: null,
            cortesia: false,
            renova: true,
            ...assinatura,
        },
        valores: { preco_plano_centavos: 3990, preco_personalizado_centavos: personalizado },
    }) as EmpresaDetalhada;

describe("descreverPrazo", () => {
    it.each([
        ["pago", {}, "Pago até 31/12/2098"],
        ["cortesia com prazo", { cortesia: true }, "Até 31/12/2098, depois vai para o Grátis"],
        ["cortesia sem prazo", { cortesia: true, acesso_ate: null }, "Sem prazo, até ser encerrada"],
        ["teste contratado", { status: "em_teste" }, "Teste até 31/12/2098, depois começa a cobrança"],
        ["teste vencido", { status: "em_teste", acesso_ate: "2020-01-02T02:59:59Z" }, "Teste terminou em 01/01/2020"],
    ] as const)("%s", (_caso, assinatura, texto) => {
        expect(EmpresasUtils.descreverPrazo(criarEmpresa(assinatura))).toBe(texto);
    });
});

describe("descreverPreco", () => {
    it("mostra o personalizado ao lado do preço do plano e some sem permissão", () => {
        const semEspacoFixo = (texto: string | null) => texto?.replaceAll("\u00a0", " ");

        expect(semEspacoFixo(EmpresasUtils.descreverPreco(criarEmpresa({}, 2500)))).toBe(
            "R$ 25,00 por mês (no plano, R$ 39,90)",
        );
        expect(EmpresasUtils.descreverPreco(criarEmpresa({ cortesia: true }))).toBe("Sem cobrança");
        expect(EmpresasUtils.descreverPreco({ ...criarEmpresa({}), valores: null })).toBeNull();
    });
});

describe("descreverLimiteComPeriodo", () => {
    it.each([
        ["orcamentos_por_dia", 3, "3 por dia"],
        ["orcamentos_por_mes", 15, "15 por mês"],
        ["orcamentos_por_dia", null, "sem limite"],
    ] as const)("%s com %s", (chave, limite, texto) => {
        expect(EmpresasUtils.descreverLimiteComPeriodo(chave, limite)).toBe(texto);
    });
});
