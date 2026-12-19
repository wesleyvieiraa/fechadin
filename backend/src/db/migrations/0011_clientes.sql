CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"telefone" text,
	"email" text,
	"documento" text,
	"endereco" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orcamentos" ADD COLUMN "cliente_id" uuid;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_empresa_telefone_unique" ON "clientes" USING btree ("empresa_id","telefone");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_empresa_documento_unique" ON "clientes" USING btree ("empresa_id","documento");--> statement-breakpoint
CREATE INDEX "clientes_empresa_nome_index" ON "clientes" USING btree ("empresa_id","nome");--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orcamentos_cliente_index" ON "orcamentos" USING btree ("cliente_id");--> statement-breakpoint
DO $$
DECLARE
    registro record;
    encontrado uuid;
BEGIN
    FOR registro IN
        SELECT o."id", o."empresa_id", o."criado_em",
            v."conteudo" #>> '{cliente,nome}' AS nome,
            nullif(v."conteudo" #>> '{cliente,telefone}', '') AS telefone,
            nullif(v."conteudo" #>> '{cliente,email}', '') AS email,
            nullif(v."conteudo" #>> '{cliente,documento}', '') AS documento
        FROM "orcamentos" o
        INNER JOIN "orcamento_versoes" v ON v."orcamento_id" = o."id" AND v."numero" = o."versao_atual"
        ORDER BY o."criado_em", o."numero"
    LOOP
        encontrado := NULL;

        IF registro.telefone IS NOT NULL THEN
            SELECT c."id" INTO encontrado FROM "clientes" c
            WHERE c."empresa_id" = registro.empresa_id AND c."telefone" = registro.telefone;
        END IF;

        IF encontrado IS NULL AND registro.documento IS NOT NULL THEN
            SELECT c."id" INTO encontrado FROM "clientes" c
            WHERE c."empresa_id" = registro.empresa_id AND c."documento" = registro.documento;
        END IF;

        IF encontrado IS NULL AND registro.telefone IS NULL AND registro.documento IS NULL THEN
            SELECT c."id" INTO encontrado FROM "clientes" c
            WHERE c."empresa_id" = registro.empresa_id
                AND lower(unaccent(regexp_replace(c."nome", '\s+', ' ', 'g'))) = lower(unaccent(regexp_replace(registro.nome, '\s+', ' ', 'g')))
            ORDER BY c."criado_em" DESC LIMIT 1;
        END IF;

        IF encontrado IS NULL THEN
            encontrado := gen_random_uuid();

            INSERT INTO "clientes" ("id", "empresa_id", "nome", "telefone", "email", "documento", "criado_em")
            VALUES (encontrado, registro.empresa_id, registro.nome, registro.telefone, registro.email, registro.documento, registro.criado_em);
        ELSE
            UPDATE "clientes" c SET
                "telefone" = coalesce(c."telefone", registro.telefone),
                "email" = coalesce(c."email", registro.email),
                "documento" = coalesce(c."documento", (
                    SELECT registro.documento WHERE NOT EXISTS (
                        SELECT 1 FROM "clientes" outro
                        WHERE outro."empresa_id" = registro.empresa_id AND outro."documento" = registro.documento
                    )
                ))
            WHERE c."id" = encontrado;
        END IF;

        UPDATE "orcamentos" SET "cliente_id" = encontrado WHERE "id" = registro.id;
    END LOOP;
END $$;
