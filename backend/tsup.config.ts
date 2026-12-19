import { defineConfig } from "tsup";

export default defineConfig({
    entry: {
        api: "src/entrypoints/api.ts",
        worker: "src/entrypoints/worker.ts",
        backup: "src/entrypoints/backup.ts",
    },
    format: ["esm"],
    target: "node22",
    platform: "node",
    sourcemap: true,
    clean: true,
    noExternal: [/^@fechadin\//],
});
