ALTER TYPE "public"."etapa_conversa" ADD VALUE 'aguardando_resposta';--> statement-breakpoint
ALTER TABLE "conversas" ADD COLUMN "rascunhos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "conversas" ADD COLUMN "orcamento_ids" uuid[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
UPDATE "conversas" SET
    "rascunhos" = CASE
        WHEN "rascunho" IS NULL OR jsonb_typeof("rascunho") <> 'object' THEN '[]'::jsonb
        ELSE jsonb_build_array(jsonb_build_object('titulo', '', 'orcamento_id', "orcamento_id", 'rascunho', "rascunho"))
    END,
    "orcamento_ids" = CASE WHEN "orcamento_id" IS NULL THEN '{}'::uuid[] ELSE ARRAY["orcamento_id"] END;
