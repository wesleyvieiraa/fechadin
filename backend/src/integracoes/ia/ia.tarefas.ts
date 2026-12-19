import { TarefaIa } from "@fechadin/shared";
import { z } from "zod";

import type { RaciocinioIa } from "./ia";

const numero = z.number().nullable();
const texto = z.string().nullable();

const esquemaCliente = z.object({ nome: texto, telefone: texto, email: texto, documento: texto });

/** Os valores saem em reais, como a pessoa escreveu; quem converte para centavos e soma é o código. */
const esquemaItem = z.object({
    descricao: z.string(),
    quantidade: numero,
    unidade: texto,
    valor_unitario_reais: numero,
});

const esquemaCondicoes = z.object({
    pagamento: texto,
    validade_dias: numero,
    observacoes: texto,
    desconto_reais: numero,
    desconto_percentual: numero,
});

/**
 * Sem `oneOf`: a OpenAI só aceita `anyOf`, que é o que `z.union` gera. O `tipo` vem primeiro em todas porque o
 * modelo escreve os campos nesta ordem: com ele depois, a operação é escolhida antes de ser pensada.
 */
const esquemaOperacao = z.union([
    z.object({ tipo: z.literal("adicionar_item"), ...esquemaItem.shape }),
    z.object({ tipo: z.literal("alterar_item"), item: z.number(), ...esquemaItem.shape, descricao: texto }),
    z.object({ tipo: z.literal("remover_item"), item: z.number() }),
    z.object({ tipo: z.literal("alterar_cliente"), ...esquemaCliente.shape }),
    z.object({ tipo: z.literal("alterar_condicoes"), ...esquemaCondicoes.shape }),
]);

export type OperacaoIa = z.infer<typeof esquemaOperacao>;

/** Formato da saída e raciocínio de cada tarefa; modelos, limites e instruções ficam no banco. */
export const TAREFAS_IA = {
    [TarefaIa.CORRECAO_TEXTO]: {
        raciocinio: "none",
        esquema: z.object({ texto: z.string() }),
    },
    [TarefaIa.EXTRACAO_ORCAMENTO]: {
        raciocinio: "low",
        esquema: z.object({
            tem_pedido: z.boolean(),
            cliente: esquemaCliente,
            itens: z.array(esquemaItem),
            ...esquemaCondicoes.shape,
        }),
    },
    [TarefaIa.EDICAO_ORCAMENTO]: {
        raciocinio: "low",
        esquema: z.object({
            intencao: z.enum(["alterar", "confirmar", "novo_orcamento", "outro"]),
            operacoes: z.array(esquemaOperacao),
        }),
    },
    [TarefaIa.CLASSIFICACAO_IMAGEM]: {
        raciocinio: "none",
        esquema: z.object({
            imagens: z.array(
                z.object({
                    imagem: z.number(),
                    tipo: z.enum(["foto", "logo", "captura_de_tela", "documento"]),
                    item: numero,
                }),
            ),
        }),
    },
} satisfies Partial<Record<TarefaIa, { raciocinio: RaciocinioIa; esquema: z.ZodType }>>;

export type TarefaObjeto = keyof typeof TAREFAS_IA;

export type SaidaIa<Tarefa extends TarefaObjeto> = z.infer<(typeof TAREFAS_IA)[Tarefa]["esquema"]>;
