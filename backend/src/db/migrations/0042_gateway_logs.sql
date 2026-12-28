CREATE TYPE "public"."operacao_gateway" AS ENUM('salvar_cliente', 'criar_assinatura', 'atualizar_assinatura', 'cancelar_assinatura', 'mudar_forma_pagamento', 'tokenizar_cartao', 'definir_cartao', 'criar_cobranca', 'listar_cobrancas', 'consultar_cobranca', 'pagar_com_cartao', 'gerar_pix', 'cancelar_cobranca', 'receber_aviso');--> statement-breakpoint
CREATE TABLE "gateway_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid,
	"provedor" text NOT NULL,
	"operacao" "operacao_gateway" NOT NULL,
	"provedor_cobranca_id" text,
	"metodo" text NOT NULL,
	"caminho" text NOT NULL,
	"status_http" integer,
	"duracao_ms" integer,
	"erro" text,
	"enviado" jsonb,
	"recebido" jsonb,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "gateway_logs_criado_em_index" ON "gateway_logs" USING btree ("criado_em");--> statement-breakpoint
CREATE INDEX "gateway_logs_empresa_index" ON "gateway_logs" USING btree ("empresa_id","criado_em");