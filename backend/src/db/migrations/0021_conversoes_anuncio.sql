CREATE TYPE "public"."evento_conversao" AS ENUM('cadastro', 'assinatura');--> statement-breakpoint
CREATE TYPE "public"."plataforma_anuncio" AS ENUM('meta', 'google_ads');--> statement-breakpoint
CREATE TABLE "conversoes_anuncio" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"evento" "evento_conversao" NOT NULL,
	"plataforma" "plataforma_anuncio" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresa_atribuicoes" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"gclid" text,
	"gbraid" text,
	"wbraid" text,
	"fbc" text,
	"fbp" text,
	"ip" text NOT NULL,
	"user_agent" text,
	"evento_cadastro_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversoes_anuncio" ADD CONSTRAINT "conversoes_anuncio_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "empresa_atribuicoes" ADD CONSTRAINT "empresa_atribuicoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversoes_anuncio_unique" ON "conversoes_anuncio" USING btree ("empresa_id","evento","plataforma");