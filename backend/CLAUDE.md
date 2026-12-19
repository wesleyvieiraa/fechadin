# backend

API REST, webhooks, worker de filas e WebSocket do FechaDin. Um código, três processos (entrypoints). Fastify 5 + Zod 4 + Drizzle (Postgres 16) + BullMQ (Redis 7).

> Convenções globais (nomenclatura, idioma, comentários, centavos, isolamento por empresa, "a tela exige → o backend exige", git) estão no `CLAUDE.md` da raiz. Este arquivo e os `CLAUDE.md` das pastas de `src/` cobrem o backend.

## Comandos

```bash
pnpm dev               # API com reload (tsx watch), lê .env
pnpm dev:worker        # worker das filas com reload
pnpm build             # tsup → dist/api.js, dist/worker.js e dist/backup.js (inclui os pacotes @fechadin/*)
pnpm start             # node dist/api.js
pnpm typecheck
pnpm test              # Vitest
pnpm db:generate       # gera a migration SQL a partir do schema
pnpm db:migrate        # aplica as migrations pendentes
pnpm db:seed           # dados de sistema: funcionalidades, planos iniciais e primeiro administrador
pnpm db:studio         # Drizzle Studio
pnpm evals             # evals da IA (chama os provedores de verdade) → evals/CLAUDE.md
pnpm banco:backup      # backup avulso do banco (pg_dump → backups/ no armazenamento), mesmo código do job diário
```

Rode a partir de `backend/` ou com `pnpm --filter @fechadin/backend <comando>` da raiz. Postgres e Redis locais: `pnpm infra:up` na raiz.

## Processos

| Entrypoint                  | Processo   | Faz                                                                                                                                          |
| --------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/entrypoints/api.ts`    | **api**    | HTTP (REST), webhooks do WhatsApp e do Asaas, autenticação; no início também o Socket.IO (`ws.fechadin.com.br` aponta para o mesmo processo) |
| `src/entrypoints/worker.ts` | **worker** | Consome as filas do BullMQ (mídia, IA, PDF, envio, agendados); mantém uma instância do Chromium para os PDFs                                 |

A api e o worker conversam **só pelo Redis** (filas e eventos) e compartilham o Postgres. O worker emite eventos de tempo real pelo `@socket.io/redis-emitter`, sem passar pela API.

## Estrutura

```
backend/
├── src/
│   ├── app.ts            # criarApp(): instância do Fastify, plugins, error handler e registro das rotas
│   ├── entrypoints/      # api.ts, worker.ts
│   ├── config/           # env.ts (Zod), redis.ts (conexão compartilhada), logger.ts (pino único)
│   ├── db/               # conexao.ts, schema/, migrations/, seeds/          → db/CLAUDE.md
│   ├── modulos/          # um diretório por módulo: routes, controller, util → modulos/CLAUDE.md
│   ├── filas/            # definição das filas, workers, agendamentos         → filas/CLAUDE.md
│   ├── integracoes/      # whatsapp, ia, pagamentos, armazenamento, email     → integracoes/CLAUDE.md
│   ├── tempo-real/       # Socket.IO (servidor e emitter)                    → tempo-real/CLAUDE.md
│   └── utils/            # erros, validação e helpers transversais            → utils/CLAUDE.md
├── drizzle.config.ts
├── tsup.config.ts
└── vitest.config.ts
```

Não crie pastas de base novas em `src/` sem combinar. Não existe camada de Service nem Repository: a lógica fica no `<entidade>.util.ts` do módulo (ver `modulos/CLAUDE.md`).

## Padrões Gerais

- **ESM + TypeScript estrito.** Imports relativos sem extensão (o tsx/tsup resolvem); `import type` para tipos.
- **Configuração só por `config/env.ts`.** Nunca leia `process.env` fora dele; variável nova entra no schema Zod e no `.env.example`.
- **Log com o logger do Fastify** (`request.log`, `app.log`) na API e o `logger` de `config/logger.ts` fora da requisição (worker, integrações). Nunca crie outro `pino()`: o único logger acrescenta a cada linha o `request_id`, o `job_id`, a `fila`, o `job` e o `empresa_id` do contexto em execução (`utils/contexto-execucao.ts`). A resposta leva o `x-request-id`. Sem `console.log` (o lint bloqueia). Nunca logue conteúdo de mensagem, documento, senha ou telefone completo (mascare: `+55 42 9****-1234`).
- **Async/await** sempre; nada de `.then` encadeado em código de regra (o `Promise.all` com `.then/.catch` curto em verificações é aceito).
- **Datas em UTC** (`timestamptz`); conversão para o fuso do usuário só na exibição.
- **Erros** são lançados como `ErroApi` (status + mensagens) e viram o envelope `{ errors: [...] }` no error handler (ver `utils/CLAUDE.md`).
- **Sentry** (`integracoes/monitoramento/monitoramento.util.ts`, desligado sem `SENTRY_DSN`): o error handler manda os 500, e o worker os jobs que esgotaram as tentativas. O evento leva só o erro e os ids do contexto como tags; corpo, cabeçalhos, URL, IP e breadcrumbs são descartados. Fora desses dois pontos, chame `MonitoramentoUtil.capturarErro(erro, tags)` só para erro engolido que precisa de atenção.

## Testes

- **Vitest**, arquivos `*.test.ts` ao lado do código testado (`orcamento.util.test.ts`, `orcamento.routes.test.ts`).
- Testes de rota usam `criarApp()` + `app.inject(...)`, sem subir servidor.
- Funções de cálculo do `*.util.ts` são puras (recebem dados, devolvem valor) e têm teste unitário.
- Integrações externas são substituídas pela interface (`CanalMensagem`, `ProvedorPagamento`, `IaUtil`) com uma implementação falsa no teste; nunca chame Meta, Asaas ou provedores de IA nos testes.
- Isolamento por empresa é testado em todo módulo com dado de cliente.
- Testes com banco usam o `fechadin_teste` (criado e migrado sozinho por `utils/testes/preparar-banco.ts`) e o banco 1 do Redis; precisam do `pnpm infra:up`. Chame `limparDados()` no `beforeEach`.
- Rotas de escrita em `/admin` exigem o cabeçalho `origin: env.ADMIN_URL` no `app.inject`.
