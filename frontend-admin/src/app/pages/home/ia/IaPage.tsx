import { PermissaoAdmin } from "@fechadin/shared";
import { Navigate, Route, Routes } from "react-router";

import { usePode } from "../../../queries/autenticacao.queries";
import CambioIa from "./CambioIa";
import CustosIa from "./CustosIa";
import ModelosIa from "./ModelosIa";
import PromptsIa from "./PromptsIa";
import TarefasIa from "./TarefasIa";

export default function IaPage() {
    const pode = usePode();
    const podeVer = pode(PermissaoAdmin.IA_VISUALIZAR);
    const podeVerCustos = pode(PermissaoAdmin.IA_CUSTOS);

    return (
        <Routes>
            {podeVer ? (
                <>
                    <Route path="modelos" element={<ModelosIa />} />
                    <Route path="tarefas" element={<TarefasIa />} />
                    <Route path="prompts" element={<PromptsIa />} />
                    <Route path="cambio" element={<CambioIa />} />
                </>
            ) : null}
            {podeVerCustos ? <Route path="custos" element={<CustosIa />} /> : null}
            <Route path="*" element={<Navigate to={podeVer ? "/ia/modelos" : "/ia/custos"} replace />} />
        </Routes>
    );
}
