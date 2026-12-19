CREATE TYPE "public"."status_orcamento" AS ENUM('rascunho', 'aguardando_confirmacao', 'gerado', 'enviado', 'visualizado', 'aprovado', 'alteracao_solicitada', 'expirado', 'pago_parcial', 'pago');--> statement-breakpoint
CREATE TYPE "public"."layout_template" AS ENUM('moderno', 'classico', 'minimalista', 'catalogo');--> statement-breakpoint
CREATE TABLE "orcamento_versoes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"orcamento_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"conteudo" jsonb NOT NULL,
	"hash" text NOT NULL,
	"pdf_chave" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orcamentos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"status" "status_orcamento" NOT NULL,
	"versao_atual" integer NOT NULL,
	"total_centavos" bigint NOT NULL,
	"valido_ate" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "layout" "layout_template" DEFAULT 'moderno' NOT NULL;--> statement-breakpoint
ALTER TABLE "orcamento_versoes" ADD CONSTRAINT "orcamento_versoes_orcamento_id_orcamentos_id_fk" FOREIGN KEY ("orcamento_id") REFERENCES "public"."orcamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "orcamento_versoes_orcamento_numero_unique" ON "orcamento_versoes" USING btree ("orcamento_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "orcamentos_empresa_numero_unique" ON "orcamentos" USING btree ("empresa_id","numero");--> statement-breakpoint
CREATE INDEX "orcamentos_empresa_criado_em_index" ON "orcamentos" USING btree ("empresa_id","criado_em");