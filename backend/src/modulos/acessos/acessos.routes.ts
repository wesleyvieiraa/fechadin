import { PermissaoAdmin } from "@fechadin/shared";
import type { FastifyInstance } from "fastify";

import { exigirPermissao } from "../../utils/autenticacao";
import * as AdministradorController from "./administrador.controller";
import * as PerfilAcessoController from "./perfil-acesso.controller";

const exigir = (...permissoes: Parameters<typeof exigirPermissao>) => ({
    preHandler: exigirPermissao(...permissoes),
});

export const rotasAcessos = async (app: FastifyInstance) => {
    // Quem cadastra ou edita administrador precisa dos perfis para escolher um.
    app.get(
        "/perfis-acesso",
        exigir(
            PermissaoAdmin.PERFIS_VISUALIZAR,
            PermissaoAdmin.ADMINISTRADORES_CRIAR,
            PermissaoAdmin.ADMINISTRADORES_EDITAR,
        ),
        PerfilAcessoController.list,
    );
    app.get("/perfis-acesso/:perfil_id", exigir(PermissaoAdmin.PERFIS_VISUALIZAR), PerfilAcessoController.get);
    app.post("/perfis-acesso", exigir(PermissaoAdmin.PERFIS_CRIAR), PerfilAcessoController.store);
    app.patch("/perfis-acesso/:perfil_id", exigir(PermissaoAdmin.PERFIS_EDITAR), PerfilAcessoController.update);
    app.delete("/perfis-acesso/:perfil_id", exigir(PermissaoAdmin.PERFIS_EXCLUIR), PerfilAcessoController.destroy);

    app.post("/administradores/list", exigir(PermissaoAdmin.ADMINISTRADORES_VISUALIZAR), AdministradorController.list);
    app.get(
        "/administradores/:administrador_id",
        exigir(PermissaoAdmin.ADMINISTRADORES_VISUALIZAR),
        AdministradorController.get,
    );
    app.post("/administradores", exigir(PermissaoAdmin.ADMINISTRADORES_CRIAR), AdministradorController.store);
    app.patch(
        "/administradores/:administrador_id",
        exigir(PermissaoAdmin.ADMINISTRADORES_EDITAR),
        AdministradorController.update,
    );
    app.post(
        "/administradores/:administrador_id/redefinir-2fa",
        exigir(PermissaoAdmin.ADMINISTRADORES_EDITAR),
        AdministradorController.redefinir2fa,
    );
    app.delete(
        "/administradores/:administrador_id",
        exigir(PermissaoAdmin.ADMINISTRADORES_EXCLUIR),
        AdministradorController.destroy,
    );
};
