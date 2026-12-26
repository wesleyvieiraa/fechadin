ALTER TYPE "public"."etapa_conversa" ADD VALUE 'aguardando_modelo';--> statement-breakpoint
ALTER TABLE "conversas" ADD COLUMN "pendencia_modelo" jsonb;--> statement-breakpoint
ALTER TABLE "midias" ADD COLUMN "chave_transparente" text;