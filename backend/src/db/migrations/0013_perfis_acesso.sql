CREATE TABLE "perfis_acesso" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"acesso_total" boolean DEFAULT false NOT NULL,
	"permissoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresa_funcionalidades" (
	"empresa_id" uuid NOT NULL,
	"funcionalidade_id" uuid NOT NULL,
	"liberada" boolean NOT NULL,
	"limite" integer,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "empresa_funcionalidades_empresa_id_funcionalidade_id_pk" PRIMARY KEY("empresa_id","funcionalidade_id")
);
--> statement-breakpoint
INSERT INTO "perfis_acesso" ("id", "nome", "descricao", "acesso_total", "permissoes")
SELECT gen_random_uuid(), perfil.nome, perfil.descricao, perfil.acesso_total, perfil.permissoes
FROM (VALUES
	('Administrador', 'Acesso total ao painel.', true, '[]'::jsonb),
	('Suporte', 'Consulta os clientes, estende o teste, dá orçamentos extras e reenvia cobranças.', false, '["clientes.visualizar", "assinatura.valores", "assinatura.faturas", "assinatura.teste", "assinatura.cota", "assinatura.reenviar_cobranca"]'::jsonb)
) AS perfil (nome, descricao, acesso_total, permissoes)
WHERE EXISTS (SELECT 1 FROM "administradores");--> statement-breakpoint
ALTER TABLE "administradores" ADD COLUMN "perfil_id" uuid;--> statement-breakpoint
UPDATE "administradores" SET "perfil_id" = (
	SELECT "id" FROM "perfis_acesso" WHERE "acesso_total" = ("administradores"."papel" = 'admin')
);--> statement-breakpoint
ALTER TABLE "administradores" ALTER COLUMN "perfil_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "administradores" ADD COLUMN "sobreposicoes" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "administradores" ADD COLUMN "sessoes_validas_desde" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "preco_personalizado_centavos" bigint;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cortesia" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "cortesia_termina_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "bloqueio_manual_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "empresa_funcionalidades" ADD CONSTRAINT "empresa_funcionalidades_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "empresa_funcionalidades" ADD CONSTRAINT "empresa_funcionalidades_funcionalidade_id_funcionalidades_id_fk" FOREIGN KEY ("funcionalidade_id") REFERENCES "public"."funcionalidades"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "perfis_acesso_nome_unique" ON "perfis_acesso" USING btree (lower("nome"));--> statement-breakpoint
CREATE INDEX "empresa_funcionalidades_funcionalidade_index" ON "empresa_funcionalidades" USING btree ("funcionalidade_id");--> statement-breakpoint
ALTER TABLE "administradores" ADD CONSTRAINT "administradores_perfil_id_perfis_acesso_id_fk" FOREIGN KEY ("perfil_id") REFERENCES "public"."perfis_acesso"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "administradores_perfil_index" ON "administradores" USING btree ("perfil_id");