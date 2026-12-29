# CLAUDE.md

## Git

**Nunca execute comandos git** (`add`, `commit`, `branch`, `checkout`, `stash`, `reset`, nem `status`/`diff` para "conferir"). O versionamento é feito só pelo dono do projeto. Ao terminar, diga o que mudou e deixe o git com ele.

---

## Convenções de Formatação de Código

O FechaDin segue as convenções da efct-nexus (`C:\dev\laon\efct-nexus`), adaptadas a um monorepo TypeScript. O lint (`pnpm lint`) e o Prettier (`pnpm format`) aplicam parte delas; o restante vale por convenção.

- **Nomenclatura:**

| O quê                                                                    | Formato                                          | Exemplo                                                  |
| ------------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------- |
| Variáveis, parâmetros, funções e métodos                                 | `camelCase`                                      | `const totalCentavos = calcularTotal(itensOrcamento);`   |
| Propriedades de objeto, payload da API, colunas do banco, chaves de JSON | `snake_case`                                     | `orcamento.empresa_id`, `{ total_centavos: 50000 }`      |
| Tipos, interfaces, componentes React, classes                            | `PascalCase`                                     | `type ItemOrcamento`, `function ResumoOrcamento()`       |
| Constantes de módulo e chaves de enum                                    | `UPPER_SNAKE_CASE`                               | `TEMPO_AGRUPAMENTO_SEGUNDOS`, `StatusOrcamento.APROVADO` |
| Valores de enum (gravados no banco e trafegados na API)                  | `snake_case` minúsculo                           | `"aguardando_confirmacao"`                               |
| Arquivos de módulo do backend                                            | `kebab-case` + sufixo da camada                  | `orcamento.controller.ts`, `orcamento-versao.util.ts`    |
| Arquivos de componente/página React                                      | `PascalCase`                                     | `ResumoOrcamento.tsx`, `OrcamentosPage.tsx`              |
| URLs da API                                                              | `kebab-case`, plural, parâmetros em `snake_case` | `/orcamentos/:orcamento_id/versoes`                      |

- Props de componente React seguem a convenção do React (`camelCase`: `textoApoio`, `onClick`), porque são parâmetros da função, não dados. Desestruturar dados mantém o nome da propriedade (`const { empresa_id } = request.usuario;`).
- Opções de bibliotecas ficam como a biblioteca exige (`queryKey`, `staleTime`, `maxRetriesPerRequest`).

```ts
// Correto
const totalCentavos = OrcamentoUtil.calcularTotal(orcamento.itens);
const resposta = { orcamento_id: orcamento.id, total_centavos: totalCentavos };

// Errado
const total_centavos = OrcamentoUtil.calcular_total(orcamento.itens);
const resposta = { orcamentoId: orcamento.id, totalCentavos };
```

- **Nomes descritivos - nunca uma letra só ou abreviação:** toda variável e todo parâmetro (inclusive em arrow functions e callbacks) tem nome completo. **Jamais** `a`, `e`, `res`, `obj`, `qtd`, `idx`, `val`, `item2`. Exceções: contadores de laço `i`/`j`, a variável do `catch (erro)` e `_` para parâmetro ignorado.

```ts
// Correto
orcamento.itens.map((item) => item.valor_unitario_centavos * item.quantidade);
const empresa = await EmpresaUtil.buscar(empresaId);

// Errado
orcamento.itens.map((i) => i.valor_unitario_centavos * i.quantidade);
const emp = await EmpresaUtil.buscar(id);
```

- **Sem alinhamento lateral extra:** um espaço antes e depois de `=`, `:` e `=>`; nunca espaços para alinhar colunas. O Prettier garante.

- **Espaçamento lógico entre blocos:** separe as fases do código (busca, cálculo, persistência, resposta) com uma linha em branco; linha em branco antes do `return` quando a função tem mais de uma instrução.

```ts
// Correto
const orcamento = await OrcamentoUtil.buscar(transacao, empresaId, orcamentoId);
const totais = OrcamentoUtil.calcularTotais(orcamento.itens);

await OrcamentoUtil.salvarTotais(transacao, orcamento.id, totais);

return totais;
```

- **Comentários só técnicos:** comentários e docblocks descrevem o que o código faz (contrato de retorno, efeito colateral, por que um detalhe técnico existe), **nunca** a regra de negócio por trás nem referências à spec ("conforme seção X da spec", "regra do follow-up"). As regras mudam; a fonte de verdade é a spec.

```ts
// Correto
/** Lança ErroApi 404 quando o orçamento não pertence à empresa da sessão. */

// Errado
/** Regra de isolamento por tenant (spec, Segurança técnica). */
```

- **Idioma:** domínio em pt-BR - tabelas, colunas, enums, rotas, funções, variáveis, filas, eventos, textos de tela e mensagens do WhatsApp (`orcamentos`, `empresa_id`, `StatusOrcamento.ENVIADO`, `/orcamentos/:orcamento_id/aprovar`, fila `saida`). Nomes impostos por biblioteca, protocolo ou infraestrutura ficam como estão (`request`, `reply`, `queryKey`, `/health`, `/webhooks/whatsapp`, `X-Hub-Signature-256`, variáveis de ambiente como `DATABASE_URL`). O glossário abaixo traduz os termos da spec.

- **Hífen simples, nunca travessão:** em código, textos de tela, mensagens, comentários, docs e respostas, use sempre o hífen simples (`-`), nunca o travessão longo (U+2014). Vale também para o valor vazio exibido nas telas (`"-"`).

- **Imports:** `import type` para tipos (o lint exige); helpers de entidade importados como namespace com o nome da camada (`import * as OrcamentoUtil from "./orcamento.util";`), para a chamada ler como na efct (`OrcamentoUtil.calcularTotais(...)`).

---

## Convenções de Trabalho

- **A tela exige → o backend exige.** Todo campo obrigatório na tela é obrigatório no schema Zod do backend, sem valor padrão silencioso - também na edição. Os schemas de formulário ficam em `packages/shared` e são usados pelos dois lados (React Hook Form no front, `validarRequest` no back), então a regra vale por construção: nunca crie um schema só no front ou só no back para o mesmo formulário.
- **Valores em centavos (inteiro) em todo o sistema.** Nada de `float` para dinheiro; o adapter de cada integração converte. Totais são calculados no código, nunca pela IA.
- **Isolamento por empresa (tenant).** Toda consulta a dado de cliente filtra por `empresa_id`, que vem **da sessão**, nunca do payload. Cada módulo tem teste que prova que uma empresa não lê nem altera dado de outra.
- **Integração externa só por interface.** A regra de negócio nunca chama SDK externo direto: passa pela interface da integração (`CanalMensagem`, `ProvedorPagamento`, `ProvedorSubconta`, `IaUtil.executar`, `ArmazenamentoUtil`). Ver `backend/src/integracoes/CLAUDE.md`.
- **Dados imutáveis ficam no `packages/shared`, sem rota.** Opções de enum, status, layouts de template, listas de referência (UFs etc.) não ganham endpoint nem tabela só para alimentar select ou rótulo: front e back importam do `@fechadin/shared`. Rota desse tipo só existe quando o dado depende do usuário, do que está cadastrado ou de configuração editável no admin (ex.: planos, modelos de IA).
- **Tempo real pelo Socket.IO, não por polling.** O evento é aviso, não dado: o front invalida a query do TanStack Query e busca o estado pela API. Ver `backend/src/tempo-real/CLAUDE.md`.
- **Fila depois do commit.** Job só é enfileirado depois que a transação que gravou os dados terminou; todo job é idempotente.
- **Valores derivados não são persistidos** (taxa de fechamento, valor fechado no mês, cota restante, métricas do painel): calcule a partir da origem. Persista o que o usuário digita, o que vem de fora (webhooks, câmbio) e os **snapshots imutáveis** que a spec exige (JSON e hash da versão do orçamento com seus totais; preços e câmbio usados em cada linha de `ia_usos`).
- **Regras de negócio na spec, não nos CLAUDE.md.** Antes de implementar um módulo, leia a seção dele em `docs/especificacao-tecnica.md`. Se a regra não estiver definida ou houver dúvida de interpretação, **pergunte antes de escolher** - não invente a regra.
- **Dependências novas:** adicione com `pnpm --filter <pacote> add <lib>` (versão atual) e diga no resumo o que entrou e por quê. Não troque uma lib da stack sem combinar.

---

## Visão Geral

**FechaDin** (fechadin.com.br) é um SaaS que transforma mensagens de WhatsApp (texto, áudio, imagens, PDFs, links) em um orçamento profissional em PDF com a marca do usuário, com link público de aprovação. O posicionamento é "ferramenta para fechar negócio": cada funcionalidade é avaliada por ajudar o tenant a fechar mais e receber mais rápido.

- **Tenant** = a empresa ou autônomo assinante (no código: `empresa`). **Cliente final** = quem recebe o orçamento (no código: `cliente`).
- **Fase atual: fase 1 (MVP).** O escopo e os critérios de aceite estão na spec ("Escopo do MVP", "Roadmap e critérios de aceite"). Funcionalidades marcadas como fase 2 ou posteriores não entram sem pedido explícito, mas o modelo de dados já pode prevê-las.

---

## Fontes de Verdade

| Fonte                 | Onde                                                                 | Para quê                                                                                   |
| --------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Especificação técnica | `docs/especificacao-tecnica.md` (cópia do documento de planejamento) | Fluxos, módulos, modelo de dados, filas, IA, planos, LGPD, critérios de aceite             |
| Marca                 | `docs/brand-guidelines.md` (direção "Grafite e laranja", aprovada)   | Paleta, tipografia, logo, voz e tom de todos os textos (telas, WhatsApp, e-mails, landing) |
| Design                | `frontend/DESIGN.md`, derivado da marca e do canvas de telas         | Telas, tokens e componentes                                                                |
| Estes CLAUDE.md       | Raiz, pacotes e pastas-chave                                         | Padrões de código                                                                          |

**Precedência:** spec → design → estes CLAUDE.md para o "como". Quando a spec mudar, atualize a cópia em `docs/`. Na dúvida, pergunte.

---

## Glossário: spec → código

A spec está escrita com nomes em inglês; o código usa pt-BR. Use sempre a coluna "Código".

| Spec                                                                                                                                                                                     | Código                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tenant, `tenant_id`                                                                                                                                                                      | empresa, `empresa_id`                                                                                                                                                                                |
| user (do tenant) / admin user                                                                                                                                                            | `usuarios` / `administradores`                                                                                                                                                                       |
| client (cliente final)                                                                                                                                                                   | `clientes`                                                                                                                                                                                           |
| quote, quote version, quote event                                                                                                                                                        | `orcamentos`, `orcamento_versoes`, `orcamento_eventos`                                                                                                                                               |
| conversation, message, media file                                                                                                                                                        | `conversas`, `mensagens`, `midias`                                                                                                                                                                   |
| support ticket, support message, support attachment                                                                                                                                      | `atendimentos`, `atendimento_mensagens`, `atendimento_anexos`                                                                                                                                        |
| plan, plan version, feature, subscription                                                                                                                                                | `planos`, `plano_versoes`, `funcionalidades`, `assinaturas`                                                                                                                                          |
| blog post, blog topic, blog suggestion, site publication, search term                                                                                                                    | `blog_posts`, `blog_temas`, `blog_sugestoes`, `blog_publicacoes`, `termos_busca` (acessos por post em `blog_acessos`)                                                                                |
| payment account, transfer                                                                                                                                                                | `contas_pagamento`, `transferencias` (módulo `recebimentos`)                                                                                                                                         |
| charge, invoice, webhook event                                                                                                                                                           | `cobrancas`, `faturas`, `eventos_webhook`                                                                                                                                                            |
| `MessagingChannel` / `PaymentProvider` / `AiService.run(task, input)`                                                                                                                    | `CanalMensagem` / `ProvedorPagamento` / `IaUtil.executar(tarefa, entrada)`                                                                                                                           |
| `can(tenantId, key)` / `remaining(tenantId, key)`                                                                                                                                        | `FuncionalidadeUtil.pode(empresaId, chave)` / `FuncionalidadeUtil.restante(empresaId, chave)`                                                                                                        |
| status `draft`, `awaiting_confirmation`, `generated`, `sent`, `viewed`, `approved`, `change_requested`, `expired`, `paid_partial`, `paid`                                                | `rascunho`, `aguardando_confirmacao`, `gerado`, `enviado`, `visualizado`, `aprovado`, `alteracao_solicitada`, `expirado`, `pago_parcial`, `pago`                                                     |
| filas `inbound`, `media`, `ai`, `pdf`, `outbound`, `payments`, `scheduled`                                                                                                               | `entrada`, `midia`, `ia`, `pdf`, `saida`, `pagamentos`, `agendados`                                                                                                                                  |
| eventos `quote.processing`, `quote.generated`, `quote.viewed`, `quote.approved`, `payment.received`, `payment_account.updated`, `subscription.updated`, `catalog.updated`                | `orcamento.processando`, `orcamento.gerado`, `orcamento.visualizado`, `orcamento.aprovado`, `pagamento.recebido`, `recebimento.atualizado`, `assinatura.atualizada`, `catalogo.atualizado`           |
| salas `tenant:{id}`, `user:{id}`, `quote:{id}`, `admin`                                                                                                                                  | `empresa:{id}`, `usuario:{id}`, `orcamento:{id}`, `admin`                                                                                                                                            |
| tarefas de IA `transcription`, `image_classification`, `quote_extraction`, `quote_edit`, `catalog_match`, `catalog_answer`, `catalog_import`, `embedding`, `post_writing`, `post_review` | `transcricao`, `classificacao_imagem`, `extracao_orcamento`, `edicao_orcamento`, `correspondencia_catalogo`, `resposta_catalogo`, `importacao_catalogo`, `embedding`, `redacao_post`, `revisao_post` |
| features `custom_template`, `approval_link`, `payment_link`, `catalog_ai`, `followup`, `remove_watermark`, limites `quotes_per_month`, `quotes_per_day`                                  | `template_personalizado`, `link_aprovacao`, `link_pagamento`, `catalogo_ia`, `follow_up`, `sem_marca_dagua`, limites `orcamentos_por_mes`, `orcamentos_por_dia`                                      |
| layouts Modern, Classic, Minimalist, Catalog                                                                                                                                             | `moderno`, `classico`, `minimalista`, `catalogo`                                                                                                                                                     |
| pacote `quote-templates`                                                                                                                                                                 | `packages/templates-orcamento`                                                                                                                                                                       |

O mapa completo de tabelas fica em `backend/src/db/CLAUDE.md`; filas e jobs em `backend/src/filas/CLAUDE.md`. Termo novo da spec sem tradução aqui: traduza seguindo o mesmo padrão e acrescente a linha.

---

## Estrutura do Monorepo

pnpm workspaces + Turborepo, TypeScript em tudo.

```
/
├─ backend/                   API, worker e WebSocket (Fastify + Drizzle + BullMQ) → backend/CLAUDE.md
├─ frontend/                  plataforma do tenant (React + Vite + TanStack Query, PWA) → frontend/CLAUDE.md
├─ frontend-admin/            painel administrativo (mesmos padrões do frontend) → frontend-admin/CLAUDE.md
├─ landing/                   site público (Next.js estático) → landing/CLAUDE.md
├─ packages/
│  ├─ shared/                 enums, schemas Zod, tipos, constantes e formatadores → packages/shared/CLAUDE.md
│  └─ templates-orcamento/    componentes React do orçamento (preview e PDF) → packages/templates-orcamento/CLAUDE.md
├─ infra/                     docker-compose de dev (e futuramente o de produção, Caddyfile, backups) → infra/CLAUDE.md
└─ docs/                      especificação técnica
```

`app/` (aplicativo nativo) e `.github/workflows/` (deploy) entram quando forem necessários.

### Mapa de CLAUDE.md

Cada pasta-chave tem o seu `CLAUDE.md` com os padrões daquela camada (carregado automaticamente ao trabalhar nela):

| Arquivo                                  | Cobre                                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/CLAUDE.md`                      | Stack, processos (api, worker, ws), estrutura, testes                                                                                   |
| `backend/src/modulos/CLAUDE.md`          | Rotas, controllers (só handlers), utils por entidade, validação, envelope de erro, HTTP status, autenticação e funcionalidades do plano |
| `backend/src/db/CLAUDE.md`               | Schema Drizzle, migrations, seeds; mapa de tabelas e convenções de coluna                                                               |
| `backend/src/filas/CLAUDE.md`            | Filas BullMQ, jobs, agendamentos, idempotência                                                                                          |
| `backend/src/integracoes/CLAUDE.md`      | WhatsApp, IA (cadeia de fallback, `ia_usos`), pagamentos, S3, e-mail                                                                    |
| `backend/src/tempo-real/CLAUDE.md`       | Socket.IO: salas, eventos, emissão pelos workers                                                                                        |
| `backend/src/utils/CLAUDE.md`            | Helpers transversais (erros, validação, paginação, transações)                                                                          |
| `frontend/CLAUDE.md`                     | Stack, estrutura e padrões das SPAs                                                                                                     |
| `frontend/src/app/components/CLAUDE.md`  | Design system e componentes                                                                                                             |
| `frontend/src/app/crud/CLAUDE.md`        | Funções de chamada à API                                                                                                                |
| `frontend/src/app/queries/CLAUDE.md`     | TanStack Query: chaves, hooks, invalidação por tempo real                                                                               |
| `frontend/src/app/pages/CLAUDE.md`       | Telas, formulários (React Hook Form + Zod), padrão de módulo                                                                            |
| `frontend/src/app/styles/CLAUDE.md`      | CSS Modules, tokens, responsivo                                                                                                         |
| `frontend/src/app/utils/CLAUDE.md`       | Constants, Types (visual dos enums), alertas, formatação                                                                                |
| `frontend-admin/CLAUDE.md`               | Particularidades do admin (2FA, papéis, Bull Board)                                                                                     |
| `landing/CLAUDE.md`                      | Next estático, SEO, consentimento e medição                                                                                             |
| `packages/shared/CLAUDE.md`              | O que entra no pacote compartilhado e como                                                                                              |
| `packages/templates-orcamento/CLAUDE.md` | Layouts do orçamento, preview = PDF                                                                                                     |
| `infra/CLAUDE.md`                        | Serviços locais e notas de produção                                                                                                     |

---

## Executar o Projeto

Pré-requisitos: Node 22, pnpm (`npm install -g pnpm`) e Docker; para ler mídias do WhatsApp, também `ffmpeg` e Poppler no PATH; para o backup do banco, o `pg_dump` 16 ou mais novo (no PATH ou em `PG_DUMP_CAMINHO`). Postgres e Redis rodam no Docker; api, worker e fronts rodam no host.

```bash
pnpm install
pnpm infra:up                         # Postgres 16 (pgvector) na porta 5434 e Redis 7 na 6380
pnpm --filter @fechadin/backend dev   # API em http://localhost:3333 (GET /health)
pnpm --filter @fechadin/backend dev:worker
pnpm --filter @fechadin/frontend dev  # http://localhost:5173
pnpm --filter @fechadin/frontend-admin dev   # http://localhost:5174
pnpm --filter @fechadin/landing dev   # http://localhost:3000
pnpm dev                              # tudo de uma vez, com o worker (turbo)
```

As portas 5434/6380 evitam conflito com outros projetos da máquina (5432, 5433 e 6379 já estão em uso). As configurações de preview do app ficam em `.claude/launch.json`.

**Verificação antes de entregar qualquer mudança:**

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm format:check
```

---

## Variáveis de Ambiente

Cada app tem `.env.example`; copie para `.env` (que não vai para o git). Variável nova entra no `.env.example` e no schema de `backend/src/config/env.ts` (back) ou no `vite-env`/`Constants` (front) na mesma mudança.

**Backend** (`backend/.env`, validado por Zod em `src/config/env.ts` - o processo não sobe com variável inválida):

| Variável                                                                             | Descrição                                                                                                                                             |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`, `LOG_LEVEL`                                                              | Ambiente e nível do log (`pino`)                                                                                                                      |
| `API_HOST`, `API_PORT`                                                               | Endereço da API (padrão `0.0.0.0:3333`)                                                                                                               |
| `APP_URL`, `ADMIN_URL`, `LANDING_URL`                                                | URLs da plataforma, do admin e da landing (CORS, links nos e-mails/WhatsApp)                                                                          |
| `WHATSAPP_PROVEDOR`                                                                  | `simulado`: grava as mensagens em `backend/whatsapp-simulado.log`, recusado em produção; `evolution`: Evolution Go, para validar; `meta`: API oficial |
| `EVOLUTION_URL`, `EVOLUTION_TOKEN`                                                   | Endereço do Evolution Go e token da instância (passo a passo em `infra/CLAUDE.md`)                                                                    |
| `META_TOKEN`, `META_NUMERO_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`               | WhatsApp Cloud API oficial: token, id do número, segredo do app e token de verificação do webhook                                                     |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_SENHA`                               | Servidor de e-mail (local: Mailtrap). Sem host, usuário e senha, nada é enviado; obrigatórios em produção                                             |
| `EMAIL_REMETENTE`                                                                    | Nome e endereço de quem envia                                                                                                                         |
| `ARMAZENAMENTO_PROVEDOR`, `S3_BUCKET`, `AWS_REGION`                                  | `local`: arquivos em `backend/arquivos-locais/`, recusado em produção; `s3`: bucket privado, com a credencial da máquina                              |
| `CHROMIUM_CAMINHO`                                                                   | Executável do Chromium que gera os PDFs; vazio usa o Google Chrome instalado                                                                          |
| `PG_DUMP_CAMINHO`                                                                    | Executável do `pg_dump` do backup (versão 16 ou mais nova); vazio usa o do PATH                                                                       |
| `DATABASE_URL`                                                                       | Postgres (local: `postgres://fechadin:fechadin@localhost:5434/fechadin`)                                                                              |
| `REDIS_URL`                                                                          | Redis das filas, cache e Socket.IO (local: `redis://localhost:6380`)                                                                                  |
| `ENCRYPTION_KEY`                                                                     | 32 bytes em hexadecimal; cifra segredos gravados no banco (2FA do admin)                                                                              |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`                                                | Provedores de IA; o que está sem chave é pulado. Só a OpenAI transcreve áudio                                                                         |
| `PAGAMENTO_GATEWAY`                                                                  | `simulado`: cobranças em memória, recusado em produção; `asaas`: Asaas, com o sandbox no local                                                        |
| `ASAAS_API_KEY`, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN`                             | Chave e endereço da API do Asaas e token que chega no cabeçalho do webhook                                                                            |
| `PAGAMENTO_CARENCIA_DIAS`                                                            | Dias entre o vencimento e o bloqueio (padrão 5)                                                                                                       |
| `TELEGRAM_BOT_TOKEN`                                                                 | Bot do Telegram que manda os alertas do admin; vazio desliga o Telegram (o sino e o navegador continuam)                                              |
| `META_PIXEL_ID`, `META_CONVERSOES_TOKEN`                                             | Meta Conversions API (cadastro e assinatura de quem aceitou os cookies de anúncios); vazio desliga                                                    |
| `GOOGLE_ADS_*`                                                                       | Google Ads API para as conversões offline: token de desenvolvedor, OAuth, conta e ids das ações de conversão; vazio desliga                           |
| `GITHUB_PUBLICACAO_TOKEN`, `GITHUB_REPOSITORIO`                                      | Publicação do blog pelo workflow `landing.yml`: token restrito ao repositório (`dono/repositorio`), com escrita em Actions; vazio desliga             |
| `SEARCH_CONSOLE_EMAIL`, `SEARCH_CONSOLE_CHAVE_PRIVADA`, `SEARCH_CONSOLE_PROPRIEDADE` | Acessos e buscas do Google no admin: conta de serviço e propriedade (`sc-domain:fechadin.com.br`); vazio desliga                                      |
| `SENTRY_DSN`                                                                         | DSN do Sentry da api e do worker; vazio desliga o envio de erros                                                                                      |
| `ADMIN_SEED_NOME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_SENHA`                            | Primeiro administrador, usados só pelo `db:seed`                                                                                                      |

Em produção não há chave da AWS: o EC2 usa IAM Role.

**Frontends:** `VITE_API_URL` (URL da API, ex.: `http://localhost:3333`) e `VITE_SENTRY_DSN` (vazio desliga o Sentry); no `frontend`, também `VITE_LANDING_URL` (link "Criar conta").

**Landing:** `NEXT_PUBLIC_API_URL` (cadastro) e `NEXT_PUBLIC_APP_URL` (para onde vai quem entra ou termina o cadastro); `NEXT_PUBLIC_CONTATO_URL` (botão do plano Empresarial; vazio mostra "Em breve"); `NEXT_PUBLIC_SENTRY_DSN` (vazio desliga o Sentry); `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID` e `NEXT_PUBLIC_META_PIXEL_ID` (vazio desliga cada um; nenhum carrega antes do consentimento).

---

## Stack

| Camada             | Tecnologia                                                                              |
| ------------------ | --------------------------------------------------------------------------------------- |
| Monorepo           | pnpm workspaces + Turborepo; TypeScript 6.0 (o typescript-eslint ainda não suporta o 7) |
| Backend            | Node 22 + Fastify 5, validação com Zod 4                                                |
| Banco              | PostgreSQL 16 + Drizzle ORM + Drizzle Kit; `pgvector`, `pg_trgm`, `unaccent`            |
| Filas e cache      | Redis 7 + BullMQ                                                                        |
| Tempo real         | Socket.IO + `@socket.io/redis-adapter` / `@socket.io/redis-emitter`                     |
| IA                 | Vercel AI SDK (`ai`) com OpenAI e Anthropic, atrás de `IaUtil`                          |
| PDF                | `templates-orcamento` renderizado em HTML + Playwright (Chromium)                       |
| Mídia              | `sharp`, `ffmpeg`, Poppler, `fflate` (DOCX), `node-html-parser` (links)                 |
| Arquivos / e-mail  | Amazon S3 (URLs pré-assinadas) / Amazon SES                                             |
| Pagamentos         | Asaas, atrás de `ProvedorPagamento`                                                     |
| WhatsApp           | WhatsApp Cloud API oficial da Meta, atrás de `CanalMensagem`; Evolution Go na validação |
| Fronts             | React 19 + Vite + TanStack Query + React Router + React Hook Form + CSS Modules         |
| Landing            | Next.js com `output: "export"`                                                          |
| Testes / qualidade | Vitest; ESLint (flat config, regra de nomenclatura) + Prettier                          |

---

## Checklist para Criar um Novo Módulo

1. Ler a seção do módulo em `docs/especificacao-tecnica.md`; levantar dúvidas antes de codar
2. `packages/shared` - enums (status, tipos) e schemas Zod dos formulários/payloads do módulo
3. `backend/src/db/schema/<dominio>.ts` - tabelas (nomes do mapa em `backend/src/db/CLAUDE.md`), depois `pnpm --filter @fechadin/backend db:generate` e revisar o SQL gerado
4. `backend/src/modulos/<modulo>/` - `<entidade>.util.ts` (regra, cálculos, consultas), `<entidade>.controller.ts` (só handlers), `<modulo>.routes.ts`, e o registro das rotas em `src/app.ts`
5. Jobs e filas, se houver (`backend/src/filas/`), e eventos de tempo real
6. Testes Vitest: caminho feliz, validação, isolamento entre empresas, bloqueios
7. Front: `crud/<entidade>.crud.ts` → `queries/<entidade>.queries.ts` → `pages/<modulo>/`
8. `pnpm typecheck && pnpm lint && pnpm test && pnpm format:check`
