import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import "./app/styles/main.css";
import * as InstalacaoUtil from "./app/utils/instalacao";
import { iniciarMonitoramento, tratarErroReact } from "./app/utils/monitoramento";

iniciarMonitoramento();

const elementoRaiz = document.getElementById("root");

if (!elementoRaiz) {
    throw new Error("Elemento #root não encontrado.");
}

// Sem o manifest, o navegador não oferece instalar o FechaDin para quem abre o link público.
if (window.location.pathname.startsWith("/o/")) {
    document.querySelector('link[rel="manifest"]')?.remove();
} else {
    InstalacaoUtil.iniciar();
}

createRoot(elementoRaiz, { onUncaughtError: tratarErroReact }).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
