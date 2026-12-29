import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: "prompt",
            // O registro fica no `AvisoNovaVersao`, que não é montado no link público.
            injectRegister: false,
            // Os ícones já entram pelo `globPatterns`.
            includeManifestIcons: false,
            manifest: {
                id: "/",
                name: "FechaDin",
                short_name: "FechaDin",
                description: "Orçamento profissional pelo WhatsApp, com a sua marca.",
                lang: "pt-BR",
                dir: "ltr",
                start_url: "/",
                scope: "/",
                display: "standalone",
                background_color: "#efefec",
                theme_color: "#2b2d33",
                categories: ["business", "productivity"],
                icons: [
                    { src: "/pwa-64x64.png", sizes: "64x64", type: "image/png" },
                    { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
                    { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
                    { src: "/maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
                ],
            },
            workbox: {
                // Só os arquivos do build; a API (outra origem) não passa pelo cache e não há `runtimeCaching`.
                // Das fontes, só o subconjunto latino; os demais vêm da rede se algum texto pedir.
                globPatterns: ["**/*.{js,css,html,svg,png,ico}", "**/*-latin-[0-9]*.woff2", "**/*-latin-opsz-*.woff2"],
                globIgnores: ["icone-app.svg"],
                navigateFallback: "/index.html",
                // O link público, os caminhos da API e o modelo de planilha sempre vão à rede.
                navigateFallbackDenylist: [/^\/o\//, /^\/web\//, /^\/publico\//, /\.xlsx$/],
                cleanupOutdatedCaches: true,
            },
        }),
    ],
    server: {
        host: true,
        port: 5173,
        strictPort: true,
    },
    preview: {
        port: 4173,
        strictPort: true,
    },
    css: {
        modules: {
            localsConvention: "camelCaseOnly",
        },
    },
});
