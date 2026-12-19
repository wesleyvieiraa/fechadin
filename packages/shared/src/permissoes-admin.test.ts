import { describe, expect, it } from "vitest";

import { PermissaoAdmin } from "./enums/permissao-admin";
import {
    aplicarSobreposicoes,
    descreverDependenciaFaltando,
    desmarcarPermissao,
    marcarPermissao,
    MODULOS_PERMISSAO,
    TODAS_PERMISSOES,
} from "./permissoes-admin";

const { CLIENTES_VISUALIZAR, ASSINATURA_VALORES, ASSINATURA_FATURAS, ASSINATURA_REENVIAR_COBRANCA, PLANOS_VISUALIZAR } =
    PermissaoAdmin;

describe("permissões do admin", () => {
    it("põe toda permissão em um grupo", () => {
        expect(MODULOS_PERMISSAO.flatMap(({ permissoes }) => permissoes).sort()).toEqual([...TODAS_PERMISSOES].sort());
    });

    it("marca o que a permissão requer e desmarca o que depende dela", () => {
        const marcadas = marcarPermissao([PLANOS_VISUALIZAR], ASSINATURA_REENVIAR_COBRANCA);

        expect(marcadas).toEqual([
            CLIENTES_VISUALIZAR,
            ASSINATURA_VALORES,
            ASSINATURA_FATURAS,
            ASSINATURA_REENVIAR_COBRANCA,
            PLANOS_VISUALIZAR,
        ]);
        expect(desmarcarPermissao(marcadas, ASSINATURA_VALORES)).toEqual([CLIENTES_VISUALIZAR, PLANOS_VISUALIZAR]);
    });

    it("sobrepõe o perfil e aponta a dependência que falta", () => {
        const efetivas = aplicarSobreposicoes([CLIENTES_VISUALIZAR, ASSINATURA_VALORES], {
            [CLIENTES_VISUALIZAR]: false,
            [PLANOS_VISUALIZAR]: true,
        });

        expect(efetivas).toEqual([ASSINATURA_VALORES, PLANOS_VISUALIZAR]);
        expect(descreverDependenciaFaltando(efetivas)).toContain("Ver a lista e o cadastro dos clientes");
        expect(descreverDependenciaFaltando([PLANOS_VISUALIZAR])).toBeNull();
    });
});
