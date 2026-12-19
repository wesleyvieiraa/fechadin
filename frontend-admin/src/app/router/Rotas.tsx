import { Navigate, Route, Routes, useLocation } from "react-router";

import Carregando from "../components/Carregando";
import ErroCarregamento from "../components/ErroCarregamento";
import LoginPage from "../pages/auth/LoginPage";
import HomePage from "../pages/home/HomePage";
import { useUsuarioLogado } from "../queries/autenticacao.queries";

/** Guarda de sessão: sem login só abre `/entrar`; depois do login volta à página pedida. */
export default function Rotas() {
    const { pathname, state } = useLocation();
    const { data: usuario, isPending, isError, refetch } = useUsuarioLogado();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    if (!usuario) {
        return (
            <Routes>
                <Route path="/entrar" element={<LoginPage />} />
                <Route path="*" element={<Navigate to="/entrar" replace state={{ destino: pathname }} />} />
            </Routes>
        );
    }

    return (
        <Routes>
            <Route path="/entrar" element={<Navigate to={state?.destino ?? "/"} replace />} />
            <Route path="/*" element={<HomePage usuario={usuario} />} />
        </Routes>
    );
}
