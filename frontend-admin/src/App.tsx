import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";

import { queryClient } from "./app/queries/queryClient";
import Rotas from "./app/router/Rotas";

export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <Rotas />
            </BrowserRouter>
        </QueryClientProvider>
    );
}
