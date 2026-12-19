import { NomeProvedorIa } from "@fechadin/shared";
import { asc } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "../../db/conexao";
import { empresas, iaUsos } from "../../db/schema";
import { semearIa } from "../../db/seeds/ia.seed";
import { semearFuncionalidades, semearPlanos } from "../../db/seeds/planos.seed";
import * as CambioUtil from "../../modulos/cambio/cambio.util";
import * as PlanoUtil from "../../modulos/planos/plano.util";
import { cadastrarEmpresa } from "../../utils/testes/cadastrar-empresa";
import { limparDados } from "../../utils/testes/limpar-dados";
import { CONSUMO_ZERO, ErroIa } from "./ia";
import { calcularCustoUsd, type TentativaIa } from "./ia-uso.util";
import { entradasIa, limparIaFalsa, modelosChamados, respostasIa } from "./ia.falso";
import * as IaUtil from "./ia.util";

const HAIKU = "claude-haiku-5-5";
const LUNA = "gpt-6-luna";
const CERTA = { texto: "À vista" };
const CONTEXTO_EVAL = { empresa_id: "eval" };
const PRECOS_AVULSO = { entrada: 1, saida: 1, cache: 0, escrita_cache: 0, minuto: 0 };

let empresaId: string;

const corrigir = () => IaUtil.executar("correcao_texto", { texto: "a vista" }, { empresa_id: empresaId });
const listarUsos = () => db.select().from(iaUsos).orderBy(asc(iaUsos.id));

beforeEach(async () => {
    await limparDados();
    await semearFuncionalidades();
    await semearPlanos();
    await semearIa();
    limparIaFalsa();

    const [plano] = await PlanoUtil.listarPublicos();

    await cadastrarEmpresa({ plano_id: plano!.id });
    empresaId = (await db.select().from(empresas))[0]!.id;
});

describe("IaUtil.executar", () => {
    it("grava o custo em dólar e em real com os preços e a cotação do momento", async () => {
        await CambioUtil.sincronizar();
        respostasIa.push(CERTA);

        expect(await corrigir()).toEqual(CERTA);

        const [uso] = await listarUsos();

        // 1000 de entrada a 0,10 + 200 de saída a 0,50 + 500 do cache a 0,01, por milhão.
        expect(uso).toMatchObject({
            empresa_id: empresaId,
            modelo: HAIKU,
            status: "sucesso",
            tentativa: 1,
            custo_usd: 0.000205,
            cotacao_usd_brl: 5.7868,
            fator_cambio: 1.07,
        });
        expect(uso!.custo_brl).toBeCloseTo(0.000205 * 5.7868 * 1.07, 6);
    });

    it("repete a falha temporária duas vezes e passa para o próximo modelo", async () => {
        const falha = () => new ErroIa("temporario", { codigo: "529" });

        respostasIa.push(falha(), falha(), falha(), CERTA);

        expect(await corrigir()).toEqual(CERTA);
        expect(modelosChamados).toEqual([HAIKU, HAIKU, HAIKU, LUNA]);
        expect((await listarUsos()).map(({ status }) => status)).toEqual(["erro", "erro", "erro", "sucesso_fallback"]);
    });

    it("devolve o erro de formato ao modelo uma vez antes de trocar", async () => {
        respostasIa.push({ errado: 1 }, { errado: 2 }, CERTA);

        expect(await corrigir()).toEqual(CERTA);
        expect(modelosChamados).toEqual([HAIKU, HAIKU, LUNA]);
        expect(entradasIa[1]).toContain("fora do formato");
        expect(entradasIa[2]).toBe("a vista");
    });

    it("para no pedido malformado e troca na hora quando o provedor está indisponível", async () => {
        respostasIa.push(new ErroIa("requisicao", { codigo: "400" }));
        await expect(corrigir()).rejects.toThrow(ErroIa);
        expect(modelosChamados).toEqual([HAIKU]);

        respostasIa.push(new ErroIa("indisponivel", { codigo: "401" }), CERTA);
        expect(await corrigir()).toEqual(CERTA);
        expect(modelosChamados).toEqual([HAIKU, HAIKU, LUNA]);
    });

    it("pula o provedor que falhou cinco vezes em pouco tempo", async () => {
        await expect(corrigir()).rejects.toThrow(ErroIa);
        await expect(corrigir()).rejects.toThrow(ErroIa);

        limparIaFalsa();
        await expect(corrigir()).rejects.toThrow(ErroIa);
        expect(modelosChamados).toEqual([]);
    });

    it("cobra a transcrição pelos segundos do áudio", async () => {
        respostasIa.push("pintura a trinta reais");

        expect(await IaUtil.transcrever(Buffer.from("audio"), 12, { empresa_id: empresaId })).toBe(
            "pintura a trinta reais",
        );
        expect((await listarUsos())[0]).toMatchObject({ segundos_audio: 30, custo_usd: 0.00225, custo_brl: null });
    });

    it("na execução avulsa usa a configuração recebida, sem gravar em ia_usos nem alimentar o disjuntor", async () => {
        const tentativas: TentativaIa[] = [];
        const avulsa = {
            configuracao: {
                modelos: [{ provedor: NomeProvedorIa.ANTHROPIC, modelo: "modelo-avulso", precos: PRECOS_AVULSO }],
                maximo_tokens: 1000,
                tempo_limite_ms: 1000,
                prompt_versao: 7,
                instrucoes: "Corrija o texto.",
            },
            aoRegistrar: (tentativa: TentativaIa) => tentativas.push(tentativa),
        };
        const corrigirAvulso = () => IaUtil.executar("correcao_texto", { texto: "a vista" }, CONTEXTO_EVAL, avulsa);

        await expect(corrigirAvulso()).rejects.toThrow(ErroIa);
        await expect(corrigirAvulso()).rejects.toThrow(ErroIa);
        respostasIa.push(CERTA);

        expect(await corrigirAvulso()).toEqual(CERTA);
        expect(tentativas).toHaveLength(7);
        expect(tentativas.at(-1)).toMatchObject({ modelo: { modelo: "modelo-avulso" }, prompt_versao: 7 });

        limparIaFalsa();
        respostasIa.push(CERTA);

        expect(await corrigir()).toEqual(CERTA);
        expect(modelosChamados).toEqual([HAIKU]);
        expect(await listarUsos()).toHaveLength(1);
    });
});

describe("calcularCustoUsd", () => {
    it("soma cada tipo de token pelo seu preço", () => {
        const milhao = 1_000_000;
        const consumo = {
            ...CONSUMO_ZERO,
            tokens_entrada: milhao,
            tokens_saida: milhao,
            tokens_cache: milhao,
            tokens_escrita_cache: milhao,
        };

        expect(calcularCustoUsd(consumo, { entrada: 2, saida: 10, cache: 0.1, escrita_cache: 2.5, minuto: 9 })).toBe(
            14.6,
        );
    });
});
