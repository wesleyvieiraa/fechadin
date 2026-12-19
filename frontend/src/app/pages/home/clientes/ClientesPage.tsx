import { Navigate, Route, Routes } from "react-router";

import DetalhesCliente from "./DetalhesCliente";
import ListaClientes from "./ListaClientes";

export default function ClientesPage() {
    return (
        <Routes>
            <Route index element={<ListaClientes />} />
            <Route path=":clienteId" element={<DetalhesCliente />} />
            <Route path="*" element={<Navigate to="/clientes" replace />} />
        </Routes>
    );
}
