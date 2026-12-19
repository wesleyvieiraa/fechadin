import { Navigate, Route, Routes } from "react-router";

import DetalhesEmpresa from "./DetalhesEmpresa";
import ListaEmpresas from "./ListaEmpresas";

export default function EmpresasPage() {
    return (
        <Routes>
            <Route index element={<ListaEmpresas />} />
            <Route path=":empresaId" element={<DetalhesEmpresa />} />
            <Route path="*" element={<Navigate to="/empresas" replace />} />
        </Routes>
    );
}
