import { Navigate, Route, Routes } from "react-router";

import DetalhesAtendimento from "./DetalhesAtendimento";
import ListaAtendimentos from "./ListaAtendimentos";

export default function AtendimentosPage() {
    return (
        <Routes>
            <Route index element={<ListaAtendimentos />} />
            <Route path=":atendimentoId" element={<DetalhesAtendimento />} />
            <Route path="*" element={<Navigate to="/atendimentos" replace />} />
        </Routes>
    );
}
