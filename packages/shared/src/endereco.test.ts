import { expect, it } from "vitest";

import { montarEndereco } from "./endereco";

it("monta o endereço só com o que foi preenchido", () => {
    const vazio = {
        logradouro: null,
        numero: null,
        complemento: null,
        bairro: null,
        cidade: null,
        uf: null,
        cep: null,
    };

    expect(montarEndereco(vazio)).toBeNull();
    expect(montarEndereco({ ...vazio, cidade: "Ponta Grossa", uf: "PR" })).toBe("Ponta Grossa/PR");
    expect(
        montarEndereco({
            logradouro: "Rua das Flores",
            numero: "100",
            complemento: "fundos",
            bairro: "Centro",
            cidade: "Ponta Grossa",
            uf: "PR",
            cep: "84010000",
        }),
    ).toBe("Rua das Flores, 100, fundos - Centro, Ponta Grossa/PR, CEP 84010-000");
});
