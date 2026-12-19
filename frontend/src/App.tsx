import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";

import AvisoNovaVersao from "./app/components/AvisoNovaVersao";
import Carregando from "./app/components/Carregando";
import { queryClient } from "./app/queries/queryClient";
import Rotas from "./app/router/Rotas";

const OrcamentoPublicoPage = lazy(() => import("./app/pages/publico/OrcamentoPublicoPage"));

/**
 * O link público fica fora de `Rotas` para abrir sem consultar a sessão.
 * O service worker (`AvisoNovaVersao`) só é registrado fora dele.
 */
export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <Routes>
                    <Route
                        path="/o/:token"
                        element={
                            <Suspense fallback={<Carregando />}>
                                <OrcamentoPublicoPage />
                            </Suspense>
                        }
                    />
                    <Route
                        path="/*"
                        element={
                            <>
                                <Rotas />
                                <AvisoNovaVersao />
                            </>
                        }
                    />
                </Routes>
            </BrowserRouter>
        </QueryClientProvider>
    );
}
