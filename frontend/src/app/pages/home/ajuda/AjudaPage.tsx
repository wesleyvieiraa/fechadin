import type { UsuarioLogado } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import DetalhesAtendimento from "./DetalhesAtendimento";
import ListaAtendimentos from "./ListaAtendimentos";
import NovoAtendimento from "./NovoAtendimento";

export default function AjudaPage({ usuario }: { usuario: UsuarioLogado }) {
    return (
        <Routes>
            <Route index element={<ListaAtendimentos />} />
            <Route path="novo" element={<NovoAtendimento />} />
            <Route path=":atendimentoId" element={<DetalhesAtendimento emSuporte={usuario.suporte !== null} />} />
            <Route path="*" element={<Navigate to="/ajuda" replace />} />
        </Routes>
    );
}
