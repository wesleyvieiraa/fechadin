import { CAMPOS_VISIVEIS_PADRAO } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import * as ModeloConversaUtil from "./modelo-conversa.util";
import type { MudancaModeloIa } from "./modelo-conversa.util";

const COMPLETO = { personalizavel: true, campos_visiveis: CAMPOS_VISIVEIS_PADRAO };
const BASICO = { ...COMPLETO, personalizavel: false };

const mudar = (campo: MudancaModeloIa["campo"], valor: string, nomeCor = ""): MudancaModeloIa => ({
    campo,
    valor,
    nome_cor: nomeCor,
});

describe("converter", () => {
    it("junta logo e cor e soma ao que já estava proposto", () => {
        const primeira = ModeloConversaUtil.converter(
            [mudar("logo", "1"), mudar("cor_principal", "#C62828", "*vermelho*")],
            ["midias/a"],
            COMPLETO,
            null,
        );

        expect(primeira).toEqual({
            alteracao: {
                logo_chave: "midias/a",
                dados: { cor_principal: "#c62828" },
                nomes_cores: { cor_principal: "vermelho" },
            },
            avisos: [],
            falta_logo: false,
        });

        const segunda = ModeloConversaUtil.converter(
            [mudar("cor_principal", "#1f4e8c", "azul")],
            [],
            COMPLETO,
            primeira.alteracao,
        );

        expect(segunda.alteracao).toMatchObject({ logo_chave: "midias/a", dados: { cor_principal: "#1f4e8c" } });
    });

    it("no plano sem template próprio aceita só o logo e a cor principal", () => {
        const { alteracao, avisos } = ModeloConversaUtil.converter(
            [mudar("cor_principal", "#1f4e8c"), mudar("layout", "classico"), mudar("fonte", "forte")],
            [],
            BASICO,
            null,
        );

        expect(alteracao!.dados).toEqual({ cor_principal: "#1f4e8c" });
        expect(avisos).toHaveLength(1);
        expect(avisos[0]).toContain("No seu plano");
    });

    it("recusa valor que o modelo não aceita e logo sem imagem", () => {
        const resultado = ModeloConversaUtil.converter(
            [mudar("cor_principal", "vermelho"), mudar("layout", "futurista"), mudar("logo", "1")],
            [],
            COMPLETO,
            null,
        );

        expect(resultado).toMatchObject({ alteracao: null, falta_logo: true });
        expect(resultado.avisos).toHaveLength(1);
    });

    it("mostra e esconde partes do PDF a partir das atuais", () => {
        const { alteracao } = ModeloConversaUtil.converter(
            [mudar("mostrar", "assinatura"), mudar("esconder", "validade")],
            [],
            COMPLETO,
            null,
        );

        expect(ModeloConversaUtil.listarMudancas(alteracao!, CAMPOS_VISIVEIS_PADRAO)).toEqual([
            "Mostrar: linhas para assinatura",
            "Esconder: validade",
        ]);
    });
});

describe("listarMudancas", () => {
    it("diz o nome da cor e o que é retirado", () => {
        const linhas = ModeloConversaUtil.listarMudancas(
            {
                logo_chave: null,
                dados: { cor_principal: "#c62828", cor_secundaria: null, layout: "classico" },
                nomes_cores: { cor_principal: "vermelho" },
            },
            CAMPOS_VISIVEIS_PADRAO,
        );

        expect(linhas).toEqual([
            "Logo: sem logo",
            "Cor principal: vermelho (#c62828)",
            "Cor de apoio: nenhuma",
            "Modelo: Clássico",
        ]);
    });
});
