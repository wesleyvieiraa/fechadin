CREATE TYPE "public"."tipo_notificacao_admin" AS ENUM('ia_gasto_empresa', 'ia_gasto_diario');--> statement-breakpoint
CREATE TABLE "notificacoes_admin" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tipo" "tipo_notificacao_admin" NOT NULL,
	"chave" text NOT NULL,
	"titulo" text NOT NULL,
	"mensagem" text NOT NULL,
	"dados" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"lida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "administradores" ADD COLUMN "telegram_chat_id" text;--> statement-breakpoint
ALTER TABLE "configuracoes" ADD COLUMN "ia_limite_empresa_mes_centavos" integer DEFAULT 4000 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracoes" ADD COLUMN "ia_limite_dia_centavos" integer DEFAULT 10000 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "notificacoes_admin_chave_unique" ON "notificacoes_admin" USING btree ("chave");--> statement-breakpoint
CREATE INDEX "notificacoes_admin_criado_em_index" ON "notificacoes_admin" USING btree ("criado_em");