import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { URL_SITE } from "../utils/constantes";
import { SCRIPT_CONSENTIMENTO_PADRAO } from "../utils/medicao";
import { IMAGEM_COMPARTILHAMENTO } from "../utils/seo";
import AvisoCookies from "./_componentes/AvisoCookies";
import GuardarOrigem from "./_componentes/GuardarOrigem";
import IniciarMonitoramento from "./_componentes/IniciarMonitoramento";
import Medicao from "./_componentes/Medicao";
import "./globals.css";

export const metadata: Metadata = {
    metadataBase: new URL(URL_SITE),
    title: "FechaDin - Orçou, FechaDin.",
    description:
        "Mande pelo WhatsApp o que você tem do serviço e receba um orçamento profissional em PDF em menos de um minuto.",
    applicationName: "FechaDin",
    openGraph: { siteName: "FechaDin", locale: "pt_BR", type: "website", images: [IMAGEM_COMPARTILHAMENTO] },
    formatDetection: { telephone: false },
};

export const viewport: Viewport = {
    themeColor: "#2b2d33",
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="pt-BR">
            <head>
                <script dangerouslySetInnerHTML={{ __html: SCRIPT_CONSENTIMENTO_PADRAO }} />
            </head>
            <body>
                <IniciarMonitoramento />
                <GuardarOrigem />
                <Medicao />
                {children}
                <AvisoCookies />
            </body>
        </html>
    );
}
