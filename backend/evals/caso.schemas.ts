import { TarefaIa, TipoMidia } from "@fechadin/shared";
import { z } from "zod";

/**
 * Termos que o texto obtido precisa conter, comparados sem acento, sem caixa e sem espaços.
 * `null` exige o campo vazio.
 */
const esquemaTermos = z.array(z.string().min(1)).min(1).nullable();

const esquemaMidia = z.object({
    tipo: z.enum([TipoMidia.AUDIO, TipoMidia.DOCUMENTO, TipoMidia.PAGINA]),
    /** Transcrição do áudio ou texto lido do documento ou da página. */
    texto: z.string().min(1),
    nome_arquivo: z.string().nullable().default(null),
    url: z.string().nullable().default(null),
});

const esquemaMensagem = z.object({
    texto: z.string().default(""),
    midias: z.array(esquemaMidia).default([]),
});

const esquemaItemEsperado = z.object({
    descricao: z.array(z.string().min(1)).min(1),
    quantidade: z.number().positive(),
    /** `""` quando o item não tem unidade; com uma lista, qualquer uma delas vale. */
    unidade: z.union([z.string(), z.array(z.string()).min(1)]),
    /** `null` quando o preço não foi informado e a IA deve deixar o item sem preço. */
    valor_unitario_centavos: z.number().int().nonnegative().nullable(),
});

/** Estado do orçamento depois que o código converte a saída da IA, com os totais calculados no código. */
const esquemaOrcamentoEsperado = z.object({
    cliente: z.object({
        nome: esquemaTermos,
        telefone: z.string().nullable(),
        email: z.string().nullable(),
        documento: z.string().nullable(),
    }),
    itens: z.array(esquemaItemEsperado),
    pagamento: esquemaTermos,
    validade_dias: z.number().int().nullable(),
    observacoes: esquemaTermos,
    desconto_centavos: z.number().int().nonnegative(),
    total_centavos: z.number().int().nonnegative(),
});

const esquemaItemAtual = z.object({
    descricao: z.string().min(1),
    quantidade: z.number().positive(),
    unidade: z.string(),
    valor_unitario_centavos: z.number().int().nonnegative().nullable(),
});

/** Rascunho já montado, ponto de partida da edição. */
const esquemaOrcamentoAtual = z.object({
    cliente: z.object({ nome: z.string(), telefone: z.string(), email: z.string(), documento: z.string() }),
    itens: z.array(esquemaItemAtual).min(1),
    desconto_centavos: z.number().int().nonnegative(),
    desconto_percentual: z.number().positive().max(100).nullable(),
    pagamento: z.string().nullable(),
    validade_dias: z.number().int().nullable(),
    observacoes: z.string(),
});

const base = {
    id: z.string().regex(/^[a-z0-9-]+$/, "Use só letras minúsculas, números e hífen no id."),
    ramo: z.string().min(1),
    /** O que o caso testa, para quem lê o relatório. */
    objetivo: z.string().min(1),
    mensagens: z.array(esquemaMensagem).min(1),
};

export const esquemaCasoExtracao = z
    .object({
        ...base,
        tarefa: z.literal(TarefaIa.EXTRACAO_ORCAMENTO),
        esperado: z.object({ tem_pedido: z.boolean(), orcamento: esquemaOrcamentoEsperado.nullable() }),
    })
    .refine(({ esperado }) => esperado.tem_pedido === (esperado.orcamento !== null), {
        message: "esperado.orcamento é obrigatório quando tem_pedido é true, e null quando é false.",
    });

export const esquemaCasoEdicao = z
    .object({
        ...base,
        tarefa: z.literal(TarefaIa.EDICAO_ORCAMENTO),
        orcamento_atual: esquemaOrcamentoAtual,
        esperado: z.object({
            intencao: z.enum(["alterar", "confirmar", "novo_orcamento", "outro"]),
            orcamento: esquemaOrcamentoEsperado.nullable(),
        }),
    })
    .refine(({ esperado }) => (esperado.intencao === "alterar") === (esperado.orcamento !== null), {
        message: 'esperado.orcamento é obrigatório quando a intenção é "alterar", e null nas outras.',
    });

export const esquemaCaso = z.union([esquemaCasoExtracao, esquemaCasoEdicao]);

export type CasoExtracao = z.infer<typeof esquemaCasoExtracao>;
export type CasoEdicao = z.infer<typeof esquemaCasoEdicao>;
export type Caso = z.infer<typeof esquemaCaso>;
export type OrcamentoEsperado = z.infer<typeof esquemaOrcamentoEsperado>;

export const TAREFAS_AVALIADAS = [TarefaIa.EXTRACAO_ORCAMENTO, TarefaIa.EDICAO_ORCAMENTO] as const;

export type TarefaAvaliada = (typeof TAREFAS_AVALIADAS)[number];
