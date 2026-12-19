import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import DetalheCupom from "./DetalheCupom";
import FormularioCupom from "./FormularioCupom";
import ListaCupons from "./ListaCupons";

export default function CuponsPage() {
    const pode = usePode();

    return (
        <Routes>
            <Route index element={<ListaCupons />} />
            {pode(PermissaoAdmin.CUPONS_CRIAR) ? <Route path="novo" element={<FormularioCupom />} /> : null}
            <Route path=":cupomId" element={<DetalheCupom />} />
            <Route path="*" element={<Navigate to="/cupons" replace />} />
        </Routes>
    );
}
