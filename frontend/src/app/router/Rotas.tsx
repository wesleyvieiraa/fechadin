import { Navigate, Route, Routes, useLocation } from "react-router";

import Carregando from "../components/Carregando";
import ErroCarregamento from "../components/ErroCarregamento";
import AssistentePage from "../pages/assistente/AssistentePage";
import LoginPage from "../pages/auth/LoginPage";
import CriarSenhaPage from "../pages/auth/CriarSenhaPage";
import RedefinirSenhaPage from "../pages/auth/RedefinirSenhaPage";
import ModalAceiteDocumentos from "../pages/documentos/ModalAceiteDocumentos";
import HomePage from "../pages/home/HomePage";
import EntradaSuportePage from "../pages/suporte/EntradaSuportePage";
import { useUsuarioLogado } from "../queries/autenticacao.queries";

/**
 * Guarda de sessão: sem login só abre as telas de acesso; depois do login, abre o assistente
 * inicial enquanto ele estiver pendente (menos na sessão de suporte) ou volta à página pedida.
 * `/suporte` troca o convite do admin pela sessão, com ou sem login anterior. Com documento em versão nova
 * ainda não aceita, o modal do aceite fica por cima de tudo (menos na sessão de suporte, que não aceita por ninguém).
 * Quem entrou com a senha provisória só vê a tela de criar a senha, em qualquer endereço.
 */
export default function Rotas() {
    const { pathname, state } = useLocation();
    const { data: usuario, isPending, isError, refetch } = useUsuarioLogado();

    if (pathname === "/suporte") {
        return <EntradaSuportePage />;
    }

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
                <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
                <Route path="*" element={<Navigate to="/entrar" replace state={{ destino: pathname }} />} />
            </Routes>
        );
    }

    if (usuario.senha_provisoria && !usuario.suporte) {
        return <CriarSenhaPage />;
    }

    const aceitePendente =
        !usuario.suporte && usuario.documentos_pendentes.length > 0 ? (
            <ModalAceiteDocumentos usuario={usuario} />
        ) : null;

    if (usuario.assistente_pendente && !usuario.suporte) {
        return (
            <>
                <Routes>
                    <Route path="/assistente/*" element={<AssistentePage usuario={usuario} />} />
                    <Route path="*" element={<Navigate to="/assistente" replace />} />
                </Routes>
                {aceitePendente}
            </>
        );
    }

    return (
        <>
            <Routes>
                <Route path="/assistente/*" element={<AssistentePage usuario={usuario} />} />
                <Route path="/entrar" element={<Navigate to={state?.destino ?? "/"} replace />} />
                <Route path="/*" element={<HomePage usuario={usuario} />} />
            </Routes>
            {aceitePendente}
        </>
    );
}
