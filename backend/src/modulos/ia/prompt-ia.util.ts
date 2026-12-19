import type { PromptIa, TarefaIa } from "@fechadin/shared";
import { desc, eq } from "drizzle-orm";

import type { Db, Transacao } from "../../db/conexao";
import { iaPrompts } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import * as TarefaIaUtil from "./tarefa-ia.util";

/** Versões do prompt da tarefa, da mais nova para a mais antiga. */
export const listar = async (transacao: Db | Transacao, tarefa: TarefaIa): Promise<PromptIa[]> => {
    const [configuracao, prompts] = await Promise.all([
        TarefaIaUtil.buscar(transacao, tarefa),
        transacao
            .select({ versao: iaPrompts.versao, texto: iaPrompts.texto, criado_em: iaPrompts.criado_em })
            .from(iaPrompts)
            .where(eq(iaPrompts.tarefa, tarefa))
            .orderBy(desc(iaPrompts.versao)),
    ]);

    return prompts.map((prompt) => ({
        ...prompt,
        ativo: prompt.versao === configuracao.prompt_versao,
        criado_em: prompt.criado_em.toISOString(),
    }));
};

/**
 * Grava o texto como a versão seguinte à última, sem pôr em uso. Lança `ErroApi` 422 quando o texto é igual ao da
 * última versão.
 */
export const criar = async (transacao: Transacao, tarefa: TarefaIa, texto: string) => {
    await TarefaIaUtil.travar(transacao, tarefa);

    const [ultima] = await transacao
        .select({ versao: iaPrompts.versao, texto: iaPrompts.texto })
        .from(iaPrompts)
        .where(eq(iaPrompts.tarefa, tarefa))
        .orderBy(desc(iaPrompts.versao))
        .limit(1);

    if (ultima?.texto === texto) {
        throw new ErroApi(422, `O texto é igual ao da versão ${ultima.versao}.`);
    }

    const [criado] = await transacao
        .insert(iaPrompts)
        .values({ tarefa, versao: (ultima?.versao ?? 0) + 1, texto })
        .returning({ id: iaPrompts.id, versao: iaPrompts.versao });

    return criado!;
};
