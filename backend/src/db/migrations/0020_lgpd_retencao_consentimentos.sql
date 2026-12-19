CREATE TYPE "public"."tipo_pedido_titular" AS ENUM('acesso', 'correcao', 'exclusao', 'portabilidade', 'outro');--> statement-breakpoint
ALTER TYPE "public"."tipo_consentimento" ADD VALUE 'cookies' BEFORE 'marketing';--> statement-breakpoint
ALTER TYPE "public"."tipo_consentimento" ADD VALUE 'dpa' BEFORE 'marketing';--> statement-breakpoint
CREATE TABLE "pedidos_titular" (
	"id" uuid PRIMARY KEY NOT NULL,
	"administrador_id" uuid,
	"empresa_id" uuid,
	"tipo" "tipo_pedido_titular" NOT NULL,
	"contato" text NOT NULL,
	"observacao" text DEFAULT '' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registros_acesso" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid,
	"usuario_id" uuid,
	"ip" text NOT NULL,
	"user_agent" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "inatividade_avisada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pedidos_titular" ADD CONSTRAINT "pedidos_titular_administrador_id_administradores_id_fk" FOREIGN KEY ("administrador_id") REFERENCES "public"."administradores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_titular" ADD CONSTRAINT "pedidos_titular_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pedidos_titular_criado_em_index" ON "pedidos_titular" USING btree ("criado_em");--> statement-breakpoint
CREATE INDEX "pedidos_titular_empresa_index" ON "pedidos_titular" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "registros_acesso_empresa_index" ON "registros_acesso" USING btree ("empresa_id","criado_em");--> statement-breakpoint
CREATE INDEX "registros_acesso_criado_em_index" ON "registros_acesso" USING btree ("criado_em");