CREATE TYPE "public"."direcao_mensagem" AS ENUM('entrada', 'saida');--> statement-breakpoint
CREATE TYPE "public"."etapa_conversa" AS ENUM('livre', 'aguardando_dados', 'aguardando_confirmacao');--> statement-breakpoint
CREATE TYPE "public"."status_midia" AS ENUM('pendente', 'pronta', 'falhou');--> statement-breakpoint
CREATE TYPE "public"."tipo_mensagem" AS ENUM('texto', 'imagem', 'audio', 'documento', 'nao_suportada');--> statement-breakpoint
CREATE TYPE "public"."tipo_midia" AS ENUM('imagem', 'pagina', 'audio', 'documento', 'link');--> statement-breakpoint
CREATE TYPE "public"."provedor_ia" AS ENUM('anthropic', 'openai');--> statement-breakpoint
CREATE TYPE "public"."status_uso_ia" AS ENUM('sucesso', 'sucesso_fallback', 'erro');--> statement-breakpoint
CREATE TYPE "public"."tarefa_ia" AS ENUM('correcao_texto', 'transcricao', 'classificacao_imagem', 'extracao_orcamento', 'edicao_orcamento');--> statement-breakpoint
CREATE TABLE "conversas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"etapa" "etapa_conversa" DEFAULT 'livre' NOT NULL,
	"rascunho" jsonb,
	"orcamento_id" uuid,
	"ultima_mensagem_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mensagens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"conversa_id" uuid NOT NULL,
	"message_id" text,
	"direcao" "direcao_mensagem" NOT NULL,
	"tipo" "tipo_mensagem" NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"chave_envio" text,
	"orcamento_versao_id" uuid,
	"processada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "midias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"midia_origem_id" uuid,
	"tipo" "tipo_midia" NOT NULL,
	"status" "status_midia" DEFAULT 'pendente' NOT NULL,
	"mime" text DEFAULT '' NOT NULL,
	"nome_arquivo" text,
	"tamanho_bytes" integer,
	"provedor_midia_id" text,
	"url" text,
	"chave" text,
	"hash" text,
	"texto" text,
	"expira_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cotacoes_cambio" (
	"dia" date PRIMARY KEY NOT NULL,
	"venda" numeric(10, 5) NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ia_modelos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provedor" "provedor_ia" NOT NULL,
	"modelo" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"precos" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ia_prompts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tarefa" "tarefa_ia" NOT NULL,
	"versao" integer NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ia_tarefas" (
	"tarefa" "tarefa_ia" PRIMARY KEY NOT NULL,
	"modelo_primario_id" uuid NOT NULL,
	"modelo_fallback_1_id" uuid,
	"modelo_fallback_2_id" uuid,
	"maximo_tokens" integer NOT NULL,
	"tempo_limite_ms" integer NOT NULL,
	"prompt_versao" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ia_usos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid,
	"orcamento_id" uuid,
	"tarefa" "tarefa_ia" NOT NULL,
	"provedor" "provedor_ia" NOT NULL,
	"modelo" text NOT NULL,
	"prompt_versao" integer NOT NULL,
	"tentativa" integer NOT NULL,
	"status" "status_uso_ia" NOT NULL,
	"tokens_entrada" integer NOT NULL,
	"tokens_saida" integer NOT NULL,
	"tokens_cache" integer NOT NULL,
	"tokens_escrita_cache" integer NOT NULL,
	"segundos_audio" numeric(10, 2) NOT NULL,
	"preco_snapshot" jsonb NOT NULL,
	"custo_usd" numeric(14, 8) NOT NULL,
	"cotacao_usd_brl" numeric(10, 5),
	"cotacao_dia" date,
	"fator_cambio" numeric(6, 4) NOT NULL,
	"custo_brl" numeric(14, 6),
	"latencia_ms" integer NOT NULL,
	"provedor_requisicao_id" text,
	"codigo_erro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orcamento_arquivos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"orcamento_versao_id" uuid NOT NULL,
	"item_posicao" integer NOT NULL,
	"chave" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "configuracoes" ADD COLUMN "agrupamento_segundos" integer DEFAULT 45 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracoes" ADD COLUMN "fator_cambio" numeric(6, 4) DEFAULT 1.07 NOT NULL;--> statement-breakpoint
ALTER TABLE "conversas" ADD CONSTRAINT "conversas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversas" ADD CONSTRAINT "conversas_orcamento_id_orcamentos_id_fk" FOREIGN KEY ("orcamento_id") REFERENCES "public"."orcamentos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_conversa_id_conversas_id_fk" FOREIGN KEY ("conversa_id") REFERENCES "public"."conversas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_orcamento_versao_id_orcamento_versoes_id_fk" FOREIGN KEY ("orcamento_versao_id") REFERENCES "public"."orcamento_versoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_mensagem_id_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_midia_origem_id_midias_id_fk" FOREIGN KEY ("midia_origem_id") REFERENCES "public"."midias"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ia_tarefas" ADD CONSTRAINT "ia_tarefas_modelo_primario_id_ia_modelos_id_fk" FOREIGN KEY ("modelo_primario_id") REFERENCES "public"."ia_modelos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ia_tarefas" ADD CONSTRAINT "ia_tarefas_modelo_fallback_1_id_ia_modelos_id_fk" FOREIGN KEY ("modelo_fallback_1_id") REFERENCES "public"."ia_modelos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ia_tarefas" ADD CONSTRAINT "ia_tarefas_modelo_fallback_2_id_ia_modelos_id_fk" FOREIGN KEY ("modelo_fallback_2_id") REFERENCES "public"."ia_modelos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ia_usos" ADD CONSTRAINT "ia_usos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ia_usos" ADD CONSTRAINT "ia_usos_orcamento_id_orcamentos_id_fk" FOREIGN KEY ("orcamento_id") REFERENCES "public"."orcamentos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamento_arquivos" ADD CONSTRAINT "orcamento_arquivos_orcamento_versao_id_orcamento_versoes_id_fk" FOREIGN KEY ("orcamento_versao_id") REFERENCES "public"."orcamento_versoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversas_empresa_unique" ON "conversas" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mensagens_message_id_unique" ON "mensagens" USING btree ("message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mensagens_chave_envio_unique" ON "mensagens" USING btree ("chave_envio");--> statement-breakpoint
CREATE INDEX "mensagens_conversa_index" ON "mensagens" USING btree ("conversa_id","criado_em");--> statement-breakpoint
CREATE INDEX "mensagens_criado_em_index" ON "mensagens" USING btree ("criado_em");--> statement-breakpoint
CREATE INDEX "midias_empresa_index" ON "midias" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "midias_mensagem_index" ON "midias" USING btree ("mensagem_id");--> statement-breakpoint
CREATE INDEX "midias_expira_em_index" ON "midias" USING btree ("expira_em");--> statement-breakpoint
CREATE UNIQUE INDEX "ia_modelos_provedor_modelo_unique" ON "ia_modelos" USING btree ("provedor","modelo");--> statement-breakpoint
CREATE UNIQUE INDEX "ia_prompts_tarefa_versao_unique" ON "ia_prompts" USING btree ("tarefa","versao");--> statement-breakpoint
CREATE INDEX "ia_usos_empresa_index" ON "ia_usos" USING btree ("empresa_id","criado_em");--> statement-breakpoint
CREATE INDEX "ia_usos_orcamento_index" ON "ia_usos" USING btree ("orcamento_id");--> statement-breakpoint
CREATE INDEX "ia_usos_criado_em_index" ON "ia_usos" USING btree ("criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "orcamento_arquivos_versao_item_unique" ON "orcamento_arquivos" USING btree ("orcamento_versao_id","item_posicao");