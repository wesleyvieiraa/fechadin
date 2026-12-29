CREATE TYPE "public"."metodo_pagamento" AS ENUM('pix', 'boleto', 'cartao');--> statement-breakpoint
CREATE TYPE "public"."status_cobranca" AS ENUM('pendente', 'paga', 'estornada');--> statement-breakpoint
CREATE TYPE "public"."status_conta_pagamento" AS ENUM('pendente', 'em_analise', 'aprovada', 'recusada');--> statement-breakpoint
CREATE TYPE "public"."status_transferencia" AS ENUM('pendente', 'concluida', 'falhou');--> statement-breakpoint
CREATE TYPE "public"."tipo_chave_pix" AS ENUM('cpf', 'cnpj', 'email', 'telefone', 'aleatoria');--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'criar_conta' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'consultar_conta' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'criar_chave_pix' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'simular_taxas' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'consultar_carteira' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'consultar_saldo' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'transferir' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."operacao_gateway" ADD VALUE 'consultar_transferencia' BEFORE 'receber_aviso';--> statement-breakpoint
ALTER TYPE "public"."tipo_evento_orcamento" ADD VALUE 'pagamento_recebido';--> statement-breakpoint
ALTER TYPE "public"."tipo_evento_orcamento" ADD VALUE 'pagamento_estornado';--> statement-breakpoint
CREATE TABLE "cobrancas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"orcamento_id" uuid NOT NULL,
	"etapa" integer NOT NULL,
	"descricao" text NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"comissao_percentual" numeric(5, 2) NOT NULL,
	"status" "status_cobranca" DEFAULT 'pendente' NOT NULL,
	"metodo" "metodo_pagamento",
	"parcelas" integer,
	"total_cobrado_centavos" bigint,
	"provedor_cliente_id" text,
	"provedor_cobranca_id" text,
	"provedor_parcelamento_id" text,
	"url_pagamento" text,
	"vencimento" date,
	"pago_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contas_pagamento" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"provedor" text NOT NULL,
	"provedor_conta_id" text NOT NULL,
	"carteira_id" text NOT NULL,
	"chave_cifrada" text NOT NULL,
	"status" "status_conta_pagamento" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transferencias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"pedido_id" uuid NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"tipo_chave" "tipo_chave_pix" NOT NULL,
	"chave_pix" text NOT NULL,
	"status" "status_transferencia" DEFAULT 'pendente' NOT NULL,
	"provedor_transferencia_id" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "eventos_webhook" ADD COLUMN "conta_pagamento_id" uuid;--> statement-breakpoint
ALTER TABLE "configuracoes" ADD COLUMN "comissao_link_percentual" numeric(5, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_orcamento_id_orcamentos_id_fk" FOREIGN KEY ("orcamento_id") REFERENCES "public"."orcamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contas_pagamento" ADD CONSTRAINT "contas_pagamento_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencias" ADD CONSTRAINT "transferencias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cobrancas_orcamento_etapa_unique" ON "cobrancas" USING btree ("orcamento_id","etapa");--> statement-breakpoint
CREATE INDEX "cobrancas_empresa_index" ON "cobrancas" USING btree ("empresa_id","criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "contas_pagamento_empresa_unique" ON "contas_pagamento" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transferencias_empresa_pedido_unique" ON "transferencias" USING btree ("empresa_id","pedido_id");--> statement-breakpoint
CREATE INDEX "transferencias_empresa_index" ON "transferencias" USING btree ("empresa_id","criado_em");--> statement-breakpoint
ALTER TABLE "eventos_webhook" ADD CONSTRAINT "eventos_webhook_conta_pagamento_id_contas_pagamento_id_fk" FOREIGN KEY ("conta_pagamento_id") REFERENCES "public"."contas_pagamento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "empresa_configuracoes" DROP COLUMN "pagamento_padrao";--> statement-breakpoint
ALTER TABLE "empresa_configuracoes" DROP COLUMN "parcelas_padrao";--> statement-breakpoint
ALTER TABLE "empresa_configuracoes" DROP COLUMN "acrescimo_padrao_percentual";--> statement-breakpoint
UPDATE "conversas" SET "configuracao" = jsonb_set("configuracao", '{etapa}', '"validade"') WHERE "configuracao" ->> 'etapa' = 'pagamento';
