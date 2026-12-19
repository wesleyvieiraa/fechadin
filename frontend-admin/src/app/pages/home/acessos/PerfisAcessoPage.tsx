import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import EditarPerfil from "./EditarPerfil";
import FormularioPerfil from "./FormularioPerfil";
import ListaPerfis from "./ListaPerfis";

export default function PerfisAcessoPage() {
    const pode = usePode();

    return (
        <Routes>
            <Route index element={<ListaPerfis />} />
            {pode(PermissaoAdmin.PERFIS_CRIAR) ? <Route path="novo" element={<FormularioPerfil />} /> : null}
            <Route path=":perfilId" element={<EditarPerfil />} />
            <Route path="*" element={<Navigate to="/perfis-acesso" replace />} />
        </Routes>
    );
}
