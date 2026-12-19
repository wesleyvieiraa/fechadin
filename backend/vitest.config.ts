import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        include: ["src/**/*.test.ts", "evals/**/*.test.ts"],
        globalSetup: "src/utils/testes/preparar-banco.ts",
        // Os arquivos dividem o mesmo banco de teste, então rodam um de cada vez.
        fileParallelism: false,
        env: {
            NODE_ENV: "test",
            LOG_LEVEL: "silent",
            APP_URL: "http://localhost:5173",
            LANDING_URL: "http://localhost:3000",
            ADMIN_URL: "http://localhost:5174",
            DATABASE_URL: "postgres://fechadin:fechadin@localhost:5434/fechadin_teste",
            REDIS_URL: "redis://localhost:6380/1",
            ENCRYPTION_KEY: "0".repeat(64),
            PAGAMENTO_GATEWAY: "simulado",
            PAGAMENTO_CARENCIA_DIAS: "5",
        },
    },
});
