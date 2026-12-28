import { Navigate, Route, Routes } from "react-router";

import FalhasSistema from "./FalhasSistema";
import FilasSistema from "./FilasSistema";
import GatewaySistema from "./GatewaySistema";
import WebhooksSistema from "./WebhooksSistema";

/** Filas, webhooks, gateway de pagamento e falhas; a rota só é registrada com `sistema.visualizar`. */
export default function SistemaPage() {
    return (
        <Routes>
            <Route path="filas" element={<FilasSistema />} />
            <Route path="webhooks" element={<WebhooksSistema />} />
            <Route path="gateway" element={<GatewaySistema />} />
            <Route path="falhas" element={<FalhasSistema />} />
            <Route path="*" element={<Navigate to="/sistema/filas" replace />} />
        </Routes>
    );
}
