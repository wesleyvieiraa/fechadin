import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import EditarPlano from "./EditarPlano";
import FormularioPlano from "./FormularioPlano";
import ListaPlanos from "./ListaPlanos";

export default function PlanosPage() {
    const pode = usePode();

    return (
        <Routes>
            <Route index element={<ListaPlanos />} />
            {pode(PermissaoAdmin.PLANOS_CRIAR) ? <Route path="novo" element={<FormularioPlano />} /> : null}
            <Route path=":planoId" element={<EditarPlano />} />
            <Route path="*" element={<Navigate to="/planos" replace />} />
        </Routes>
    );
}
