ALTER TABLE "conversas" DROP CONSTRAINT "conversas_orcamento_id_orcamentos_id_fk";
--> statement-breakpoint
ALTER TABLE "conversas" DROP COLUMN "rascunho";--> statement-breakpoint
ALTER TABLE "conversas" DROP COLUMN "orcamento_id";