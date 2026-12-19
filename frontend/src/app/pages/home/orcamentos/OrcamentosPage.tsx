import { Navigate, Route, Routes } from "react-router";

import DetalhesOrcamento from "./DetalhesOrcamento";
import EditarOrcamento from "./EditarOrcamento";
import ListaOrcamentos from "./ListaOrcamentos";
import NovoOrcamento from "./NovoOrcamento";

export default function OrcamentosPage({ usuarioId }: { usuarioId: string }) {
    return (
        <Routes>
            <Route index element={<ListaOrcamentos />} />
            <Route path="novo" element={<NovoOrcamento usuarioId={usuarioId} />} />
            <Route path=":orcamentoId" element={<DetalhesOrcamento />} />
            <Route path=":orcamentoId/editar" element={<EditarOrcamento usuarioId={usuarioId} />} />
            <Route path="*" element={<Navigate to="/orcamentos" replace />} />
        </Routes>
    );
}
