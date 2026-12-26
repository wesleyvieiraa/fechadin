import { ChaveFuncionalidade, type DadosPlano, LimiteFuncionalidade, NOMES_FUNCIONALIDADE } from "@fechadin/shared";
import { sql } from "drizzle-orm";

import * as PlanoUtil from "../../modulos/planos/plano.util";
import { db } from "../conexao";
import { funcionalidades, planos } from "../schema";

const PLANOS_INICIAIS: DadosPlano[] = [
    {
        nome: "Grátis",
        preco_centavos: 0,
        orcamentos_por_dia: 3,
        orcamentos_por_mes: 15,
        funcionalidades: [],
        mais_vendido: false,
    },
    {
        nome: "Essencial",
        preco_centavos: 3990,
        orcamentos_por_dia: null,
        orcamentos_por_mes: 60,
        funcionalidades: [
            ChaveFuncionalidade.TEMPLATE_PERSONALIZADO,
            ChaveFuncionalidade.SEM_MARCA_DAGUA,
            ChaveFuncionalidade.LINK_APROVACAO,
        ],
        mais_vendido: false,
    },
    {
        nome: "Profissional",
        preco_centavos: 7990,
        orcamentos_por_dia: null,
        orcamentos_por_mes: 200,
        funcionalidades: Object.values(ChaveFuncionalidade),
        mais_vendido: false,
    },
];

/** Cadastra as funcionalidades que faltam e atualiza o nome das existentes. */
export const semearFuncionalidades = async () => {
    const chaves = [...Object.values(ChaveFuncionalidade), ...Object.values(LimiteFuncionalidade)];

    await db
        .insert(funcionalidades)
        .values(chaves.map((chave) => ({ chave, nome: NOMES_FUNCIONALIDADE[chave] })))
        .onConflictDoUpdate({ target: funcionalidades.chave, set: { nome: sql`excluded.nome` } });
};

/** Cria os planos iniciais só com a tabela vazia, para não desfazer o que foi editado no admin. */
export const semearPlanos = async () => {
    const [existente] = await db.select({ id: planos.id }).from(planos).limit(1);

    if (existente) {
        process.stdout.write("Planos: já existem, nada a fazer.\n");

        return;
    }

    await db.transaction(async (transacao) => {
        for (const plano of PLANOS_INICIAIS) {
            await PlanoUtil.criar(transacao, plano);
        }
    });

    process.stdout.write(`Planos criados: ${PLANOS_INICIAIS.map((plano) => plano.nome).join(", ")}.\n`);
};
