import { TarefaIa } from "@fechadin/shared";
import { z } from "zod";

export const esquemaParametrosModelo = z.object({ modelo_id: z.uuid("Modelo inválido.") });

export const esquemaParametrosTarefa = z.object({ tarefa: z.enum(TarefaIa, "Tarefa inválida.") });

export const esquemaParametrosPrompt = esquemaParametrosTarefa.extend({
    versao: z.coerce.number("Versão inválida.").int("Versão inválida.").min(1, "Versão inválida."),
});
