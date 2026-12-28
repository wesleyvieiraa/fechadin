import type { UsuarioLogado } from "@fechadin/shared";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useMatch } from "react-router";

import Carregando from "../../components/Carregando";
import { useTempoReal } from "../../queries/useTempoReal";
import styles from "../../styles/HomePage.module.css";
import AvisoAssinatura from "./AvisoAssinatura";
import FaixaSuporte from "./FaixaSuporte";
import MenuPrincipal from "./MenuPrincipal";
import PainelPage from "./painel/PainelPage";

const AjudaPage = lazy(() => import("./ajuda/AjudaPage"));
const AjustesPage = lazy(() => import("./ajustes/AjustesPage"));
const CatalogoPage = lazy(() => import("./catalogo/CatalogoPage"));
const ClientesPage = lazy(() => import("./clientes/ClientesPage"));
const OrcamentosPage = lazy(() => import("./orcamentos/OrcamentosPage"));

/** Área logada: menu e as rotas dos módulos. */
export default function HomePage({ usuario }: { usuario: UsuarioLogado }) {
    const telaOrcamento = useMatch("/orcamentos/:orcamentoId");
    const telaEdicao = useMatch("/orcamentos/:orcamentoId/editar");
    const telaCliente = useMatch("/clientes/:clienteId");
    const telaAjuste = useMatch("/ajustes/:secao");
    const telaAjuda = useMatch("/ajuda/:atendimentoId");
    const telaImportacao = useMatch("/catalogo/importar");
    const telaAssinatura = telaAjuste?.params.secao === "assinatura";
    const telaInterna = [telaOrcamento, telaEdicao, telaCliente, telaAjuste, telaAjuda, telaImportacao].some(
        (tela) => tela !== null,
    );

    useTempoReal();

    return (
        <div className={styles.casca}>
            <MenuPrincipal usuario={usuario} telaInterna={telaInterna} />

            <main className={`${styles.conteudo} ${telaInterna ? styles.interna : ""}`}>
                <div className={styles.centro}>
                    <FaixaSuporte usuario={usuario} />
                    {telaAssinatura ? null : <AvisoAssinatura usuario={usuario} />}
                    <Suspense fallback={<Carregando />}>
                        <Routes>
                            <Route path="/" element={<PainelPage usuario={usuario} />} />
                            <Route path="/orcamentos/*" element={<OrcamentosPage usuarioId={usuario.id} />} />
                            <Route path="/clientes/*" element={<ClientesPage />} />
                            <Route path="/catalogo/*" element={<CatalogoPage usuario={usuario} />} />
                            <Route path="/ajustes/*" element={<AjustesPage usuario={usuario} />} />
                            <Route path="/ajuda/*" element={<AjudaPage usuario={usuario} />} />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </Suspense>
                </div>
            </main>
        </div>
    );
}
