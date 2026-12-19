import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import EditarAdministrador from "./EditarAdministrador";
import ListaAdministradores from "./ListaAdministradores";
import NovoAdministrador from "./NovoAdministrador";

export default function AdministradoresPage() {
    const pode = usePode();

    return (
        <Routes>
            <Route index element={<ListaAdministradores />} />
            {pode(PermissaoAdmin.ADMINISTRADORES_CRIAR) ? <Route path="novo" element={<NovoAdministrador />} /> : null}
            {pode(PermissaoAdmin.ADMINISTRADORES_EDITAR) ? (
                <Route path=":administradorId" element={<EditarAdministrador />} />
            ) : null}
            <Route path="*" element={<Navigate to="/administradores" replace />} />
        </Routes>
    );
}
