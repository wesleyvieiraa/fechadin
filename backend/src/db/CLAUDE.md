# Banco de Dados (Drizzle: schema, migrations, seeds)

PostgreSQL 16 + Drizzle ORM. O schema é TypeScript em `schema/`; as migrations SQL são geradas pelo Drizzle Kit, revisadas e versionadas em `migrations/`.

```
db/
├── conexao.ts      # db (drizzle + postgres-js) e clientePostgres
├── schema/         # um arquivo por domínio (contas.ts, orcamentos.ts, planos.ts, ia.ts ...) + index.ts que reexporta
├── migrations/     # SQL gerado (drizzle-kit generate) e SQL escrito à mão (extensões, índices especiais)
└── seeds/          # dados de sistema e de demonstração
```

## Fluxo de Migration

1. Altere/crie a tabela em `schema/<dominio>.ts` e reexporte em `schema/index.ts`.
2. `pnpm db:generate` → revise o SQL gerado (nome de tabela, tipos, índices, `on delete`).
3. `pnpm db:migrate` para aplicar localmente.
4. Extensões (`vector`, `pg_trgm`, `unaccent`), índices HNSW/GIN e colunas `tsvector` geradas entram como migration SQL escrita à mão (`pnpm drizzle-kit generate --custom --name <nome>`).
5. Nunca edite uma migration que já foi aplicada em produção: crie outra. No deploy, `drizzle-kit migrate` roda logo após o backup do banco.
6. O deploy não roda seed: mudança em dados de sistema de um banco existente (prompts, modelos, planos) vai numa migration `--custom`, que não faz nada num banco vazio.

## Convenções de Tabela

- **Nomes em pt-BR, plural, `snake_case`**: `orcamentos`, `orcamento_versoes`. Tabela filha usa a mãe como qualificador no singular (`orcamento_eventos`, `plano_funcionalidades`).
- **Colunas sem prefixo de tabela** (`status`, `numero`, `empresa_id`) - diferente da efct.
- **Chave primária UUID v7** gerada na aplicação (`id: colunaId()`, de `schema/comum.ts`). Nunca exponha id sequencial em URL pública.
- **FK** = `<entidade_no_singular>_id` (`empresa_id`, `orcamento_id`, `plano_versao_id`) com `.references(() => tabela.id, { onDelete: ... })` explícito.
- **`empresa_id` em toda tabela de dado de cliente**, com índice (geralmente composto, começando por `empresa_id`).
- **Dinheiro em centavos:** `bigint({ mode: "number" })`, coluna com sufixo `_centavos` (`total_centavos`, `preco_centavos`). Custos de IA em `numeric` com a precisão da spec (`custo_usd numeric(14,8)`, `custo_brl numeric(14,6)`).
- **Datas** em `timestamp({ withTimezone: true })` (UTC), nomes terminados em `_em` (`aprovado_em`, `expira_em`, `teste_termina_em`). Toda tabela tem `criado_em` e `atualizado_em` (`...colunasTempo`, de `schema/comum.ts`).
- **Status de fluxo** = `pgEnum` criado a partir do enum do `@fechadin/shared` (mesmos valores):

```ts
import { StatusOrcamento } from "@fechadin/shared";

export const statusOrcamentoEnum = pgEnum("status_orcamento", StatusOrcamento);

export const orcamentos = pgTable(
    "orcamentos",
    {
        id: colunaId(),
        empresa_id: uuid()
            .notNull()
            .references(() => empresas.id, { onDelete: "cascade" }),
        numero: integer().notNull(),
        status: statusOrcamentoEnum().notNull().default(StatusOrcamento.RASCUNHO),
        total_centavos: bigint({ mode: "number" }).notNull().default(0),
        ...colunasTempo,
    },
    (tabela) => [uniqueIndex("orcamentos_empresa_numero_unique").on(tabela.empresa_id, tabela.numero)],
);
```

- **Booleans** com nome afirmativo (`ativo`, `cortesia`, `confirmado`); `ativo` só existe quando a tela tem um toggle de ativar/desativar.
- **JSON** em `jsonb` tipado (`jsonb().$type<ConteudoVersaoOrcamento>()`), com o tipo vindo do `@fechadin/shared`.
- **Unicidade** de valores externos: `message_id` da Meta, ID do evento de webhook, `provedor` + `provedor_*_id` - é o que garante a idempotência dos jobs e webhooks.
- **Dado novo da empresa:** a chave estrangeira leva `onDelete: "cascade"` até `empresas`, porque excluir a conta apaga só essa linha, e o dado entra em `privacidade/exportacao.util.ts`.
- **Cliente e orçamento:** `orcamentos.cliente_id` é definido por `ClienteVinculoUtil` a cada versão e fica `null` quando o cadastro é excluído. Os dados impressos no orçamento estão no `conteudo` da versão, nunca no cadastro.
- **Nada de nome de gateway em coluna:** `provedor` + `provedor_cliente_id`, `provedor_assinatura_id`, `provedor_cobranca_id`.

## Exclusão

- **Conta sem uso** (sem assinatura paga e sem login nem mensagem no WhatsApp por 90 dias) é avisada aos 83 dias e excluída do mesmo jeito pelo job `contas.verificar_inatividade`; `empresas.inatividade_avisada_em` guarda o aviso.
- **Exclusão de conta (LGPD) é física e em cascata** (`onDelete: "cascade"` a partir de `empresas`), incluindo os arquivos no S3 (job de limpeza). Tabelas de auditoria guardam só o mínimo e não dependem do cascade.
- Para as demais entidades, defina com o dono do projeto ao modelar a tabela se a exclusão é física ou lógica (`excluido_em`); não presuma.
- Registros que são prova (versões do orçamento, eventos de aceite, `ia_usos`, `eventos_webhook`, `gateway_logs`) **nunca** são editados: só inseridos.

## Valores Calculados

Não crie coluna para o que se calcula da origem (taxa de fechamento, valor fechado no mês, cota restante, métricas). Exceções exigidas pela spec, que são snapshots: JSON + hash SHA-256 da versão do orçamento (com os totais), `preco_snapshot`/câmbio/custos em `ia_usos`, e o total/versão atual em `orcamentos` para listar sem abrir o JSON.

## Mapa de Tabelas

Nomes definidos para o modelo de dados da spec (tradução do glossário do `CLAUDE.md` da raiz). Crie cada tabela quando implementar o módulo, com estes nomes:

| Domínio           | Spec                                                                                                                 | Tabela                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contas            | `tenants`, `users`, `tenant_settings`, `consents`                                                                    | `empresas`, `usuarios`, `empresa_configuracoes`, `consentimentos` (um aceite por documento e versão), `registros_acesso` (login na plataforma, 6 meses; não está na spec original), `empresa_atribuicoes` e `conversoes_anuncio` (visita do anúncio, só com consentimento, e conversões já enviadas)                                                                                                  |
| Templates         | `templates`                                                                                                          | `templates`                                                                                                                                                                                                                                                                                                                                                                                           |
| Orçamentos        | `clients`, `quotes`, `quote_versions`, `quote_assets`, `quote_events`                                                | `clientes`, `orcamentos`, `orcamento_versoes`, `orcamento_arquivos`, `orcamento_eventos`                                                                                                                                                                                                                                                                                                              |
| Conversas         | `conversations`, `messages`                                                                                          | `conversas`, `mensagens`                                                                                                                                                                                                                                                                                                                                                                              |
| Mídia             | `media_files`                                                                                                        | `midias`                                                                                                                                                                                                                                                                                                                                                                                              |
| Planos            | `features`, `plans`, `plan_versions`, `plan_features`, `subscriptions`, `tenant_feature_overrides`, `usage_counters` | `funcionalidades`, `planos`, `plano_versoes`, `plano_funcionalidades`, `assinaturas`, `assinatura_eventos` (fim do teste, cancelamento e reativação, para o painel do admin; não está na spec original), `empresa_funcionalidades`, `contadores_uso`                                                                                                                                                  |
| Pagamentos        | `payment_accounts`, `charges`, `invoices`, `webhook_events`                                                          | `contas_pagamento`, `cobrancas`, `faturas`, `eventos_webhook`, `gateway_logs` (chamadas ao provedor e avisos descartados, 5 anos, sem chave estrangeira; não está na spec original)                                                                                                                                                                                                                   |
| IA                | `ai_models`, `ai_tasks`, `ai_prompts`, `ai_usage`, `ai_corrections`, `exchange_rates`                                | `ia_modelos`, `ia_tarefas`, `ia_prompts`, `ia_usos`, `ia_correcoes`, `cotacoes_cambio`                                                                                                                                                                                                                                                                                                                |
| Admin             | `admin_users`, `audit_logs`, `coupons`                                                                               | `administradores`, `auditorias`, `cupons` e `cupom_usos` (uma linha por empresa que usou; é a contagem de usos), `configuracoes` (linha única com os padrões globais, como `dias_teste`; não está na spec original), `notificacoes_admin` (sino de alertas, `chave` única evita repetir o mesmo alerta), `pedidos_titular` (pedido de cliente final encaminhado à empresa; não está na spec original) |
| Atendimento       | `support_tickets`, `support_messages`, `support_attachments`                                                         | `atendimentos` (`cliente_leu_em` define o não lido), `atendimento_mensagens` (só inserção), `atendimento_anexos`                                                                                                                                                                                                                                                                                      |
| Blog              | `blog_*`                                                                                                             | `blog_posts` (`conteudo` é a edição, `conteudo_publicado` o que está no site), `blog_temas` (fila de temas), `blog_sugestoes` (revisão da IA), `blog_publicacoes` (deploys da landing pedidos no admin), `blog_acessos` (cliques e impressões por post e dia), `termos_busca`                                                                                                                         |
| Catálogo (fase 2) | `catalog_items`, `catalog_aliases`, `quote_item_index`, `tenant_rules`                                               | `catalogo_itens` (única por empresa, nome e unidade normalizados), `catalogo_apelidos`, `orcamento_itens_indice` (itens dos orçamentos enviados, só a última versão); `empresa_regras` ainda não existe. `embedding` nulo, ou com outro `embedding_modelo`, é refeito pelo job                                                                                                                        |

O endereço do link público é `orcamento_versoes.token` (um por versão). `orcamento_eventos` guarda envio, visualização, aprovação e pedido de alteração, com `versao_hash`, `ip` e `user_agent` do visitante.

Colunas da spec em inglês são traduzidas do mesmo jeito (`created_at` → `criado_em`, `trial_ends_at` → `teste_termina_em`, `is_comped` → `cortesia`, `price_override_cents` → `preco_personalizado_centavos`, `input_tokens` → `tokens_entrada`). Termos técnicos sem tradução natural ficam como estão (`hash`, `token`, `wa_id`, `message_id`, `user_agent`, `embedding`, `prompt`).

`public.sem_acento` (criada na migration do catálogo) é a `unaccent` marcada como imutável, para usar em coluna gerada.

## Seeds

`seeds/` cria os dados de sistema (funcionalidades, planos iniciais, modelos e tarefas de IA, primeiro administrador) e, fora de produção, dados de demonstração. Seeds são idempotentes (upsert pela chave natural), para rodar mais de uma vez sem duplicar.
