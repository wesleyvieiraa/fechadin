CREATE TYPE "public"."tipo_evento_assinatura" AS ENUM('teste_terminou', 'cancelada', 'reativada');--> statement-breakpoint
CREATE TABLE "assinatura_eventos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tipo" "tipo_evento_assinatura" NOT NULL,
	"mensalidade_centavos" bigint NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assinatura_eventos" ADD CONSTRAINT "assinatura_eventos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assinatura_eventos_tipo_index" ON "assinatura_eventos" USING btree ("tipo","criado_em");--> statement-breakpoint
CREATE INDEX "assinatura_eventos_empresa_index" ON "assinatura_eventos" USING btree ("empresa_id");