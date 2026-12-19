import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as SessaoSuporteController from "../suporte/sessao-suporte.controller";
import * as EmpresaController from "./empresa.controller";

const exigir = (...permissoes: Parameters<typeof exigirPermissao>) => ({
    preHandler: exigirPermissao(...permissoes),
});

export const rotasEmpresas = async (app: FastifyInstance) => {
    const escolherPlano = exigir(PermissaoAdmin.ASSINATURA_TROCAR_PLANO, PermissaoAdmin.ASSINATURA_CORTESIA);
    const cortesia = exigir(PermissaoAdmin.ASSINATURA_CORTESIA);
    const bloqueio = exigir(PermissaoAdmin.CLIENTES_BLOQUEAR);

    app.post("/empresas/list", exigir(PermissaoAdmin.CLIENTES_VISUALIZAR), EmpresaController.list);
    app.get("/empresas/planos", escolherPlano, EmpresaController.listarPlanos);
    app.get("/empresas/:empresa_id", exigir(PermissaoAdmin.CLIENTES_VISUALIZAR), EmpresaController.get);

    app.post(
        "/empresas/:empresa_id/alterar-prazo-teste",
        exigir(PermissaoAdmin.ASSINATURA_TESTE),
        EmpresaController.alterarPrazoTeste,
    );
    app.post(
        "/empresas/:empresa_id/trocar-plano",
        exigir(PermissaoAdmin.ASSINATURA_TROCAR_PLANO),
        EmpresaController.trocarPlano,
    );
    app.post(
        "/empresas/:empresa_id/definir-preco",
        exigir(PermissaoAdmin.ASSINATURA_PRECO),
        EmpresaController.definirPreco,
    );
    app.post("/empresas/:empresa_id/conceder-cortesia", cortesia, EmpresaController.concederCortesia);
    app.post("/empresas/:empresa_id/encerrar-cortesia", cortesia, EmpresaController.encerrarCortesia);
    app.post(
        "/empresas/:empresa_id/adicionar-cota",
        exigir(PermissaoAdmin.ASSINATURA_COTA),
        EmpresaController.adicionarCota,
    );
    app.post("/empresas/:empresa_id/bloquear", bloqueio, EmpresaController.bloquear);
    app.post("/empresas/:empresa_id/desbloquear", bloqueio, EmpresaController.desbloquear);
    app.post(
        "/empresas/:empresa_id/definir-funcionalidades",
        exigir(PermissaoAdmin.CLIENTES_FUNCIONALIDADES),
        EmpresaController.definirFuncionalidades,
    );
    app.post(
        "/empresas/:empresa_id/entrar-como-cliente",
        exigir(PermissaoAdmin.CLIENTES_ENTRAR),
        SessaoSuporteController.entrarComoCliente,
    );

    app.post(
        "/empresas/:empresa_id/faturas/list",
        exigir(PermissaoAdmin.ASSINATURA_FATURAS),
        EmpresaController.listarFaturas,
    );
    app.post(
        "/empresas/:empresa_id/faturas/:fatura_id/reenviar",
        exigir(PermissaoAdmin.ASSINATURA_REENVIAR_COBRANCA),
        EmpresaController.reenviarCobranca,
    );
};
