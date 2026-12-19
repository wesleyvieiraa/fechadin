CREATE TYPE "public"."papel_administrador" AS ENUM('admin', 'suporte');--> statement-breakpoint
CREATE TABLE "administradores" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"senha_hash" text NOT NULL,
	"segredo_2fa_cifrado" text NOT NULL,
	"papel" "papel_administrador" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auditorias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"administrador_id" uuid,
	"acao" text NOT NULL,
	"entidade" text NOT NULL,
	"entidade_id" uuid,
	"antes" jsonb,
	"depois" jsonb,
	"ip" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auditorias" ADD CONSTRAINT "auditorias_administrador_id_administradores_id_fk" FOREIGN KEY ("administrador_id") REFERENCES "public"."administradores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "administradores_email_unique" ON "administradores" USING btree ("email");--> statement-breakpoint
CREATE INDEX "auditorias_criado_em_index" ON "auditorias" USING btree ("criado_em");--> statement-breakpoint
CREATE INDEX "auditorias_entidade_index" ON "auditorias" USING btree ("entidade","entidade_id");--> statement-breakpoint
CREATE INDEX "auditorias_administrador_index" ON "auditorias" USING btree ("administrador_id");