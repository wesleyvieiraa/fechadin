ALTER TABLE "consentimentos" ALTER COLUMN "ip" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "consentimentos" ADD COLUMN "message_id" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "senha_provisoria" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "conversas" ADD COLUMN "configuracao" jsonb;