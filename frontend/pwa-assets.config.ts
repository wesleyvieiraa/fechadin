import { defineConfig } from "@vite-pwa/assets-generator/config";

/**
 * Gera os ícones do PWA em `public/` a partir de `public/icone-app.svg`: `pnpm gerar-icones`.
 * O maskable e o da Apple ficam sobre fundo branco, com a margem que o sistema recorta.
 */
export default defineConfig({
    headLinkOptions: {
        preset: "2023",
    },
    preset: {
        transparent: {
            sizes: [64, 192, 512],
            favicons: [[48, "favicon.ico"]],
            padding: 0,
        },
        maskable: {
            sizes: [512],
            padding: 0.2,
            resizeOptions: { background: "#ffffff" },
        },
        apple: {
            sizes: [180],
            padding: 0.1,
            resizeOptions: { background: "#ffffff" },
        },
    },
    images: ["public/icone-app.svg"],
});
