CREATE TYPE "public"."status_assinatura" AS ENUM('em_teste', 'ativa', 'em_atraso', 'bloqueada', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."papel_usuario" AS ENUM('dono', 'membro');--> statement-breakpoint
CREATE TYPE "public"."ramo_atividade" AS ENUM('reformas', 'marcenaria', 'eletrica', 'hidraulica', 'pintura', 'serralheria', 'vidracaria', 'gesso', 'climatizacao', 'jardinagem', 'limpeza', 'outro');--> statement-breakpoint
CREATE TYPE "public"."tipo_consentimento" AS ENUM('termos', 'privacidade', 'marketing');--> statement-breakpoint
CREATE TABLE "assinaturas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"plano_versao_id" uuid NOT NULL,
	"status" "status_assinatura" NOT NULL,
	"teste_termina_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "configuracoes" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"dias_teste" integer DEFAULT 7 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuracoes_linha_unica" CHECK ("configuracoes"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "consentimentos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" "tipo_consentimento" NOT NULL,
	"versao_documento" text NOT NULL,
	"ip" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"ramo" "ramo_atividade" NOT NULL,
	"wa_id" text NOT NULL,
	"origem" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"senha_hash" text NOT NULL,
	"papel" "papel_usuario" NOT NULL,
	"email_verificado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_plano_versao_id_plano_versoes_id_fk" FOREIGN KEY ("plano_versao_id") REFERENCES "public"."plano_versoes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentimentos" ADD CONSTRAINT "consentimentos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assinaturas_empresa_unique" ON "assinaturas" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "assinaturas_plano_versao_index" ON "assinaturas" USING btree ("plano_versao_id");--> statement-breakpoint
CREATE INDEX "consentimentos_usuario_index" ON "consentimentos" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "empresas_wa_id_unique" ON "empresas" USING btree ("wa_id");--> statement-breakpoint
CREATE INDEX "empresas_criado_em_index" ON "empresas" USING btree ("criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_unique" ON "usuarios" USING btree ("email");--> statement-breakpoint
CREATE INDEX "usuarios_empresa_index" ON "usuarios" USING btree ("empresa_id");