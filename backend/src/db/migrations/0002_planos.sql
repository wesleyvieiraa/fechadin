CREATE TYPE "public"."chave_funcionalidade" AS ENUM('template_personalizado', 'link_aprovacao', 'link_pagamento', 'catalogo_ia', 'follow_up', 'sem_marca_dagua', 'orcamentos_por_mes');--> statement-breakpoint
CREATE TABLE "funcionalidades" (
	"id" uuid PRIMARY KEY NOT NULL,
	"chave" "chave_funcionalidade" NOT NULL,
	"nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plano_funcionalidades" (
	"plano_versao_id" uuid NOT NULL,
	"funcionalidade_id" uuid NOT NULL,
	"limite" integer,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plano_funcionalidades_plano_versao_id_funcionalidade_id_pk" PRIMARY KEY("plano_versao_id","funcionalidade_id")
);
--> statement-breakpoint
CREATE TABLE "plano_versoes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"plano_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"preco_centavos" bigint NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"arquivado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plano_funcionalidades" ADD CONSTRAINT "plano_funcionalidades_plano_versao_id_plano_versoes_id_fk" FOREIGN KEY ("plano_versao_id") REFERENCES "public"."plano_versoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_funcionalidades" ADD CONSTRAINT "plano_funcionalidades_funcionalidade_id_funcionalidades_id_fk" FOREIGN KEY ("funcionalidade_id") REFERENCES "public"."funcionalidades"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_versoes" ADD CONSTRAINT "plano_versoes_plano_id_planos_id_fk" FOREIGN KEY ("plano_id") REFERENCES "public"."planos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "funcionalidades_chave_unique" ON "funcionalidades" USING btree ("chave");--> statement-breakpoint
CREATE INDEX "plano_funcionalidades_funcionalidade_index" ON "plano_funcionalidades" USING btree ("funcionalidade_id");--> statement-breakpoint
CREATE UNIQUE INDEX "plano_versoes_plano_numero_unique" ON "plano_versoes" USING btree ("plano_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "planos_nome_unique" ON "planos" USING btree (lower("nome"));