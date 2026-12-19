CREATE TYPE "public"."campo_orcamento" AS ENUM('documento_cliente', 'validade', 'pagamento', 'observacoes', 'assinatura');--> statement-breakpoint
CREATE TYPE "public"."fonte_template" AS ENUM('moderna', 'classica', 'forte');--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "cor_secundaria" text;--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "fonte" "fonte_template" DEFAULT 'moderna' NOT NULL;--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "campos_visiveis" "campo_orcamento"[] DEFAULT '{"documento_cliente","validade","pagamento","observacoes"}' NOT NULL;