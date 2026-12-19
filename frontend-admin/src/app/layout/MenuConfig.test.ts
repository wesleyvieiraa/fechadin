import { PermissaoAdmin, TODAS_PERMISSOES } from "@fechadin/shared";
import { describe, expect, it } from "vitest";

import { buscarTrilha, filtrarMenu } from "./MenuConfig";

describe("filtrarMenu", () => {
    const listarTitulos = (permissoes: PermissaoAdmin[]) => filtrarMenu(permissoes).map(({ titulo }) => titulo);

    it("mostra só o que as permissões abrem", () => {
        expect(listarTitulos(TODAS_PERMISSOES)).toEqual(expect.arrayContaining(["Clientes", "Planos", "Acessos"]));
        expect(listarTitulos([PermissaoAdmin.CLIENTES_VISUALIZAR])).toContain("Clientes");
        expect(listarTitulos([PermissaoAdmin.CLIENTES_VISUALIZAR])).not.toContain("Planos");
    });

    it("mostra o grupo só com as páginas permitidas e o esconde quando não sobra nenhuma", () => {
        const acessos = filtrarMenu([PermissaoAdmin.PERFIS_VISUALIZAR]).find(({ titulo }) => titulo === "Acessos");

        expect(acessos?.submenu?.map(({ rota }) => rota)).toEqual(["/perfis-acesso"]);
        expect(listarTitulos([])).not.toContain("Acessos");
    });
});

describe("buscarTrilha", () => {
    it("devolve o título da página direta e das rotas internas dela", () => {
        expect(buscarTrilha("/planos")).toEqual(["Planos"]);
        expect(buscarTrilha("/planos/123/editar")).toEqual(["Planos"]);
    });

    it("inclui o grupo quando a página está num submenu", () => {
        expect(buscarTrilha("/ia/prompts")).toEqual(["IA", "Prompts"]);
    });

    it("devolve vazio para rota fora do menu", () => {
        expect(buscarTrilha("/planos-antigos")).toEqual([]);
    });
});
