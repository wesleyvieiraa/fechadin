ALTER TABLE "templates" ALTER COLUMN "formato_envio" SET DEFAULT 'a4';--> statement-breakpoint
UPDATE "templates" SET "formato_envio" = 'a4' WHERE "formato_envio" = 'celular';
