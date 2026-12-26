import { type ConfiguracaoConversa, type EtapaConfiguracao, EtapaConversa } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import { interpretar } from "./configuracao-resposta.util";

const responder = (etapa: EtapaConfiguracao, texto: string, mudancas: Partial<ConfiguracaoConversa> = {}) => {
    const configuracao = { etapa, cor_sugerida: null, pagamento: null, ...mudancas };

    return interpretar({ etapa: EtapaConversa.LIVRE, configuracao }, texto, null);
};

describe("interpretar", () => {
    it.each<[EtapaConfiguracao, string, string]>([
        ["cor", "Azul", "#1f4e8c"],
        ["cor", "marrom madeira", "#7a4a22"],
        ["cor", "#AABBCC", "#aabbcc"],
        ["documento", "CPF 529.982.247-25", "52998224725"],
        ["documento", "11.222.333/0001-81", "11222333000181"],
        ["telefone", "(42) 3222-1234", "4232221234"],
        ["telefone", "+55 42 99999-1234", "42999991234"],
        ["email", "Contato@Empresa.com", "contato@empresa.com"],
        ["pagamento", "1", "À vista no Pix"],
        ["pagamento", "metade de entrada e o resto no pix", "Metade de entrada e o resto no pix"],
        ["validade", "15 dias", "15"],
        ["observacoes", "Obs: não inclui material", "não inclui material"],
    ])("em %s lê %s", (etapa, texto, valor) => {
        expect(responder(etapa, texto)).toEqual({ tipo: "valor", valor });
    });

    it("lê CEP com número e cidade com estado", () => {
        expect(responder("endereco", "84010-000, 123")).toEqual({ tipo: "cep", cep: "84010000", numero: "123" });
        expect(responder("endereco", "CEP 84010000")).toEqual({ tipo: "cep", cep: "84010000", numero: "" });
        expect(responder("endereco", "são josé do rio preto/sp")).toEqual({
            tipo: "cidade",
            cidade: "São José do Rio Preto",
            uf: "SP",
        });
    });

    it.each<[EtapaConfiguracao, string]>([
        ["logo", "Pintura para a Ana"],
        ["cor", "Pintura da sala, 800 reais, para a Ana"],
        ["cor", "tira a pintura"],
        ["documento", "Pintura de 35 m² a 28,90"],
        ["telefone", "Pintura para a Ana, 42 99999-1234"],
        ["endereco", "Orçamento para a Ana em Ponta Grossa PR"],
        ["pagamento", "Pintura da sala 800 no pix para a Ana"],
        ["pagamento", "muda o pagamento para pix"],
        ["validade", "2 portas a 300"],
        ["observacoes", "não inclui material"],
    ])("em %s deixa passar o outro assunto: %s", (etapa, texto) => {
        expect(responder(etapa, texto)).toBeNull();
    });

    it("recusa valor inválido", () => {
        expect(responder("cor", "furta-cor")).toBeNull();
        expect(responder("cor", "turquesa")).toMatchObject({ tipo: "invalida" });
        expect(responder("cor", "1")).toMatchObject({ tipo: "invalida" });
        expect(responder("telefone", "99999-1234")).toMatchObject({ tipo: "invalida" });
        expect(responder("validade", "900")).toMatchObject({ tipo: "invalida" });
    });

    it("só responde com a conversa livre", () => {
        const configuracao = { etapa: "telefone", cor_sugerida: null, pagamento: null } as const;

        expect(interpretar({ etapa: EtapaConversa.AGUARDANDO_CONFIRMACAO, configuracao }, "1", null)).toBeNull();
        expect(interpretar({ etapa: EtapaConversa.LIVRE, configuracao: null }, "1", null)).toBeNull();
        expect(interpretar({ etapa: EtapaConversa.LIVRE, configuracao }, "", "outra")).toBeNull();
    });
});
