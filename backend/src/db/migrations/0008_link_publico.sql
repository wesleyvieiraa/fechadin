CREATE TYPE "public"."tipo_evento_orcamento" AS ENUM('enviado', 'visualizado', 'aprovado', 'alteracao_solicitada');--> statement-breakpoint
CREATE TABLE "orcamento_eventos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"orcamento_id" uuid NOT NULL,
	"tipo" "tipo_evento_orcamento" NOT NULL,
	"versao_hash" text NOT NULL,
	"nome" text,
	"mensagem" text,
	"ip" text,
	"user_agent" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orcamento_versoes" ADD COLUMN "token" text;--> statement-breakpoint
UPDATE "orcamento_versoes" SET "token" = translate(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '+/=', '-_');--> statement-breakpoint
ALTER TABLE "orcamento_versoes" ALTER COLUMN "token" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orcamento_eventos" ADD CONSTRAINT "orcamento_eventos_orcamento_id_orcamentos_id_fk" FOREIGN KEY ("orcamento_id") REFERENCES "public"."orcamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orcamento_eventos_orcamento_index" ON "orcamento_eventos" USING btree ("orcamento_id","criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "orcamento_versoes_token_unique" ON "orcamento_versoes" USING btree ("token");