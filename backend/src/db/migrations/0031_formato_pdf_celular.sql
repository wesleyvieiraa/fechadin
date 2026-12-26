CREATE TYPE "public"."formato_pdf" AS ENUM('celular', 'a4');--> statement-breakpoint
ALTER TABLE "orcamento_versoes" ADD COLUMN "pdf_celular_chave" text;--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "formato_envio" "formato_pdf" DEFAULT 'celular' NOT NULL;