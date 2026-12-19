CREATE TYPE "public"."ciclo_assinatura" AS ENUM('mensal', 'anual');--> statement-breakpoint
CREATE TYPE "public"."status_fatura" AS ENUM('pendente', 'paga', 'cancelada', 'estornada');--> statement-breakpoint
CREATE TYPE "public"."tipo_fatura" AS ENUM('assinatura', 'troca_plano', 'pacote_extra');--> statement-breakpoint
CREATE TABLE "eventos_webhook" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provedor" text NOT NULL,
	"evento_id" text NOT NULL,
	"conteudo" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faturas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid,
	"tipo" "tipo_fatura" NOT NULL,
	"status" "status_fatura" NOT NULL,
	"plano_versao_id" uuid,
	"ciclo" "ciclo_assinatura",
	"descricao" text NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"vencimento" date NOT NULL,
	"pago_em" timestamp with time zone,
	"url_pagamento" text NOT NULL,
	"provedor" text NOT NULL,
	"provedor_cobranca_id" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "ciclo" "ciclo_assinatura" DEFAULT 'mensal' NOT NULL;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "periodo_termina_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cancelada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cota_extra" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "proxima_plano_versao_id" uuid;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "proximo_ciclo" "ciclo_assinatura";--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "mudanca_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "provedor" text;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "provedor_cliente_id" text;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "provedor_assinatura_id" text;--> statement-breakpoint
ALTER TABLE "faturas" ADD CONSTRAINT "faturas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faturas" ADD CONSTRAINT "faturas_plano_versao_id_plano_versoes_id_fk" FOREIGN KEY ("plano_versao_id") REFERENCES "public"."plano_versoes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "eventos_webhook_evento_unique" ON "eventos_webhook" USING btree ("provedor","evento_id");--> statement-breakpoint
CREATE UNIQUE INDEX "faturas_cobranca_unique" ON "faturas" USING btree ("provedor","provedor_cobranca_id");--> statement-breakpoint
CREATE INDEX "faturas_empresa_index" ON "faturas" USING btree ("empresa_id","vencimento");--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_proxima_plano_versao_id_plano_versoes_id_fk" FOREIGN KEY ("proxima_plano_versao_id") REFERENCES "public"."plano_versoes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assinaturas_status_index" ON "assinaturas" USING btree ("status");