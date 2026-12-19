# Imagens de produção do backend. O contexto do build é a raiz do monorepo (pnpm workspace).
#   target api       → node dist/api.js (REST, webhooks e Socket.IO)
#   target worker    → node dist/worker.js, com Chromium, ffmpeg, Poppler e pg_dump; também node dist/backup.js
#   target migracao  → dependências de desenvolvimento e código-fonte; roda db:migrate e db:seed
# Build: docker compose -f infra/docker-compose.prod.yml build

ARG NODE_VERSAO=22-bookworm-slim

# ---------- base: Node + pnpm (versão do packageManager da raiz, via corepack) ----------
FROM node:${NODE_VERSAO} AS base
ENV PNPM_HOME=/pnpm \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

# Só os manifestos: a camada de dependências é reaproveitada enquanto eles não mudam.
FROM base AS manifestos
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY packages/shared/package.json packages/shared/
COPY packages/templates-orcamento/package.json packages/templates-orcamento/

# ---------- build: todas as dependências do backend + tsup ----------
FROM manifestos AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@fechadin/backend..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY packages/templates-orcamento packages/templates-orcamento
COPY backend backend
RUN pnpm --filter @fechadin/backend build

# ---------- migracao: drizzle-kit e tsx para migrations e seed ----------
FROM build AS migracao
# O drizzle.config.ts chama process.loadEnvFile(".env"), que falha sem o arquivo; as variáveis vêm do compose.
RUN touch backend/.env
WORKDIR /app/backend
CMD ["pnpm", "db:migrate"]

# ---------- producao: só dependências de produção + dist ----------
FROM manifestos AS producao
ENV NODE_ENV=production
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter "@fechadin/backend..."
COPY --from=build /app/backend/dist backend/dist
WORKDIR /app/backend

# ---------- api ----------
FROM producao AS api
USER node
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://localhost:3333/health').then((resposta) => process.exit(resposta.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "--enable-source-maps", "dist/api.js"]

# ---------- worker: Chromium da versão do playwright-core, ffmpeg, Poppler e pg_dump 16 ----------
FROM producao AS worker
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    CHROMIUM_CAMINHO=/usr/local/bin/chromium
# --with-deps instala as bibliotecas e fontes do sistema que o Chromium usa; o link fixa o caminho,
# que muda a cada versão do Playwright. O Debian bookworm traz o cliente do Postgres 15, que não exporta um servidor 16:
# o pg_dump vem do repositório oficial do PostgreSQL (PGDG), na versão do servidor.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg poppler-utils ca-certificates postgresql-common \
    && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
    && apt-get install -y --no-install-recommends postgresql-client-16 \
    && ./node_modules/.bin/playwright-core install --with-deps --no-shell chromium \
    && ln -s "$(find "$PLAYWRIGHT_BROWSERS_PATH" -type f -name chrome -path '*/chromium-*' | head -n 1)" "$CHROMIUM_CAMINHO" \
    && test -x "$CHROMIUM_CAMINHO" \
    && rm -rf /var/lib/apt/lists/*
USER node
CMD ["node", "--enable-source-maps", "dist/worker.js"]
