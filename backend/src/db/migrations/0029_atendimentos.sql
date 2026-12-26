CREATE TYPE "public"."autor_atendimento" AS ENUM('cliente', 'suporte');--> statement-breakpoint
CREATE TYPE "public"."status_atendimento" AS ENUM('recebido', 'em_analise', 'resolvido');--> statement-breakpoint
CREATE TYPE "public"."tipo_atendimento" AS ENUM('suporte', 'problema', 'sugestao');--> statement-breakpoint
ALTER TYPE "public"."tipo_notificacao_admin" ADD VALUE 'atendimento';--> statement-breakpoint
CREATE TABLE "atendimento_anexos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "atendimento_mensagens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"atendimento_id" uuid NOT NULL,
	"autor" "autor_atendimento" NOT NULL,
	"usuario_id" uuid,
	"administrador_id" uuid,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "atendimentos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid,
	"tipo" "tipo_atendimento" NOT NULL,
	"status" "status_atendimento" DEFAULT 'recebido' NOT NULL,
	"assunto" text NOT NULL,
	"cliente_leu_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atendimento_anexos" ADD CONSTRAINT "atendimento_anexos_mensagem_id_atendimento_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."atendimento_mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimento_mensagens" ADD CONSTRAINT "atendimento_mensagens_atendimento_id_atendimentos_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimento_mensagens" ADD CONSTRAINT "atendimento_mensagens_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimento_mensagens" ADD CONSTRAINT "atendimento_mensagens_administrador_id_administradores_id_fk" FOREIGN KEY ("administrador_id") REFERENCES "public"."administradores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "atendimento_anexos_mensagem_index" ON "atendimento_anexos" USING btree ("mensagem_id");--> statement-breakpoint
CREATE INDEX "atendimento_mensagens_atendimento_index" ON "atendimento_mensagens" USING btree ("atendimento_id","criado_em");--> statement-breakpoint
CREATE INDEX "atendimentos_empresa_index" ON "atendimentos" USING btree ("empresa_id","criado_em");--> statement-breakpoint
CREATE INDEX "atendimentos_status_index" ON "atendimentos" USING btree ("status");