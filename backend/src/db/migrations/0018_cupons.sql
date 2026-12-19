CREATE TYPE "public"."tipo_desconto" AS ENUM('percentual', 'valor_fixo');--> statement-breakpoint
CREATE TABLE "cupom_usos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"cupom_id" uuid NOT NULL,
	"empresa_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cupons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"codigo" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"tipo_desconto" "tipo_desconto" NOT NULL,
	"valor_desconto" bigint NOT NULL,
	"quantidade_faturas" integer,
	"valido_ate" date,
	"limite_usos" integer,
	"plano_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"ciclo" "ciclo_assinatura",
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cupom_id" uuid;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cupom_faturas_restantes" integer;--> statement-breakpoint
ALTER TABLE "faturas" ADD COLUMN "desconto_centavos" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "cupom_cadastro" text;--> statement-breakpoint
ALTER TABLE "cupom_usos" ADD CONSTRAINT "cupom_usos_cupom_id_cupons_id_fk" FOREIGN KEY ("cupom_id") REFERENCES "public"."cupons"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cupom_usos" ADD CONSTRAINT "cupom_usos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cupom_usos_cupom_empresa_unique" ON "cupom_usos" USING btree ("cupom_id","empresa_id");--> statement-breakpoint
CREATE INDEX "cupom_usos_empresa_index" ON "cupom_usos" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cupons_codigo_unique" ON "cupons" USING btree ("codigo");--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_cupom_id_cupons_id_fk" FOREIGN KEY ("cupom_id") REFERENCES "public"."cupons"("id") ON DELETE restrict ON UPDATE no action;