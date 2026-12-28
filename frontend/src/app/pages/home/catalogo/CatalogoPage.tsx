import { ChaveFuncionalidade, type UsuarioLogado } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import CatalogoBloqueado from "./CatalogoBloqueado";
import ImportacaoCatalogo from "./ImportacaoCatalogo";
import ListaCatalogo from "./ListaCatalogo";

export default function CatalogoPage({ usuario }: { usuario: UsuarioLogado }) {
    const liberado = usuario.funcionalidades.includes(ChaveFuncionalidade.CATALOGO_IA);

    return (
        <Routes>
            <Route index element={liberado ? <ListaCatalogo /> : <CatalogoBloqueado usuario={usuario} />} />
            {liberado ? <Route path="importar" element={<ImportacaoCatalogo />} /> : null}
            <Route path="*" element={<Navigate to="/catalogo" replace />} />
        </Routes>
    );
}
