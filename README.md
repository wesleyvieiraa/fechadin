# FechaDin

SaaS que transforma uma mensagem de WhatsApp (texto, áudio, imagens, PDFs, links) em um orçamento profissional em PDF com a marca do usuário, com link público de aprovação. "Orçou, FechaDin."

- `backend/` - API, webhooks, worker de filas e WebSocket (Fastify + Drizzle + BullMQ)
- `frontend/` - plataforma do tenant (React + Vite)
- `frontend-admin/` - painel administrativo (React + Vite)
- `landing/` - site público (Next.js estático)
- `packages/shared/` - enums, schemas e tipos compartilhados
- `packages/templates-orcamento/` - componentes do orçamento (preview e PDF)
- `infra/` - serviços de desenvolvimento (Docker)

## 📘 Documentação

- Especificação técnica (fluxos, módulos, modelo de dados, roadmap): [`docs/especificacao-tecnica.md`](docs/especificacao-tecnica.md)
- Padrões de código: os `CLAUDE.md` da raiz e de cada pasta

## 🔀 Dependências e versões

- Node 22
- pnpm 12
- Docker (Postgres 16 com pgvector e Redis 7)

## 🔧 Setup

- Instale o pnpm, se ainda não tiver:

```bash
npm install -g pnpm
```

- Na raiz, instale as dependências de todos os pacotes:

```bash
pnpm install
```

- Crie os `.env` a partir dos exemplos:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp frontend-admin/.env.example frontend-admin/.env
cp landing/.env.example landing/.env
```

- Gere a `ENCRYPTION_KEY` e cole no `backend/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- Suba o Postgres (porta 5434) e o Redis (porta 6380):

```bash
pnpm infra:up
```

## ⚙️ Migrations

- Para gerar a migration depois de alterar o schema em `backend/src/db/schema/`:

```bash
pnpm --filter @fechadin/backend db:generate
```

- Para aplicar as migrations:

```bash
pnpm --filter @fechadin/backend db:migrate
```

## 🔑 Primeiro administrador

- Preencha `ADMIN_SEED_NOME`, `ADMIN_SEED_EMAIL` e `ADMIN_SEED_SENHA` no `backend/.env` e rode a seed. O QR Code do 2FA aparece uma única vez, no terminal:

```bash
pnpm --filter @fechadin/backend db:seed
```

## ▶️ Execução

- Tudo de uma vez (API, worker, fronts e landing):

```bash
pnpm dev
```

- Ou cada parte:

```bash
pnpm --filter @fechadin/backend dev          # API em http://localhost:3333 (GET /health)
pnpm --filter @fechadin/backend dev:worker   # worker das filas
pnpm --filter @fechadin/frontend dev         # http://localhost:5173
pnpm --filter @fechadin/frontend-admin dev   # http://localhost:5174
pnpm --filter @fechadin/landing dev          # http://localhost:3000
```

- O cadastro e o login por código precisam do worker rodando. Sem a API da Meta, o código não chega ao celular: leia em `backend/whatsapp-simulado.log`.
- A correção de texto do assistente usa a `ANTHROPIC_API_KEY` do `backend/.env`. Sem ela, o texto fica como foi digitado.
- E-mails ficam em `backend/email-simulado.log`. Para enviar de verdade, preencha as variáveis `SMTP_*` no `backend/.env` e reinicie a API e o worker.

## 🧪 Verificação

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm format:check
```

## 🤖 Claude Code

Os `CLAUDE.md` espalhados pelo repositório definem as convenções (nomenclatura, idioma pt-BR, camadas do backend, padrões de tela) e são carregados automaticamente pelo Claude Code ao trabalhar em cada pasta. As configurações de preview dos servidores ficam em `.claude/launch.json`.
