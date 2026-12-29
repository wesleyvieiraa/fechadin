import { esquemaTemplate, TarefaIa, TipoMidia } from "@fechadin/shared";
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

/** Mensagem já respondida, ou resposta do FechaDin, antes das que o caso testa. */
const esquemaAnterior = z.object({ autor: z.enum(["prestador", "fechadin"]), texto: z.string().min(1) });

const esquemaItemEsperado = z.object({
    descricao: z.array(z.string().min(1)).min(1),
    quantidade: z.number().positive(),
    /** `""` quando o item não tem unidade; com uma lista, qualquer uma delas vale. */
    unidade: z.union([z.string(), z.array(z.string()).min(1)]),
    /** `null` quando o preço não foi informado e a IA deve deixar o item sem preço. */
    valor_unitario_centavos: z.number().int().nonnegative().nullable(),
    desconto_centavos: z.number().int().nonnegative().default(0),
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
    parcelas: z.number().int().nullable().default(null),
    acrescimo_percentual: z.number().nullable().default(null),
    /** Ausente quando o caso não confere o pagamento pelo link. */
    cobranca: z
        .object({
            /** Porcentagem ou centavos de cada etapa, na ordem; `null` na última. */
            etapas: z.array(z.number().nullable()),
            metodos: z.array(z.string()),
            parcelas: z.number().int(),
            taxa_por: z.string(),
        })
        .nullish(),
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
    desconto_centavos: z.number().int().nonnegative().default(0),
});

/** Rascunho já montado, ponto de partida da edição. */
const esquemaOrcamentoAtual = z.object({
    titulo: z.string().default(""),
    /** Já virou PDF: não está em montagem, mas pode ser mudado ou copiado. */
    ja_gerado: z.boolean().default(false),
    cliente: z.object({ nome: z.string(), telefone: z.string(), email: z.string(), documento: z.string() }),
    itens: z.array(esquemaItemAtual).min(1),
    desconto_centavos: z.number().int().nonnegative(),
    desconto_percentual: z.number().positive().max(100).nullable(),
    pagamento: z.string().nullable(),
    parcelas: z.number().int().nullable().default(null),
    acrescimo_percentual: z.number().nullable().default(null),
    validade_dias: z.number().int().nullable(),
    observacoes: z.string(),
});

const base = {
    id: z.string().regex(/^[a-z0-9-]+$/, "Use só letras minúsculas, números e hífen no id."),
    ramo: z.string().min(1),
    /** O que o caso testa, para quem lê o relatório. */
    objetivo: z.string().min(1),
    historico: z.array(esquemaAnterior).default([]),
    mensagens: z.array(esquemaMensagem).min(1),
    /** Mudança já proposta, à espera da resposta. */
    proposta_modelo: esquemaTemplate.partial().nullable().default(null),
    /** Número do orçamento que o sistema acabou de oferecer para refazer. */
    oferta_refazer: z.number().int().positive().nullable().default(null),
    /** O que muda em relação à aparência padrão. */
    modelo_atual: z
        .object({ cor_principal: z.string(), cor_logo: z.string(), cor_anterior: z.string(), tem_logo: z.boolean() })
        .partial()
        .default({}),
    /** As mensagens também respondiam à oferta do catálogo, e essa parte já foi atendida. */
    catalogo_atendido: z.boolean().default(false),
    /** A empresa cobra pelo link: as condições viram `cobranca`, e o texto sai delas. */
    recebe_pelo_link: z.boolean().default(false),
};

/** O que a IA deve entender sobre a aparência do PDF. Nas cores, `valor` ausente aceita qualquer código válido. */
const modelo = z
    .object({
        proposta: z.enum(["nada", "confirma", "recusa"]).default("nada"),
        mudancas: z.array(z.object({ campo: z.string().min(1), valor: z.string().optional() })).default([]),
    })
    .default({ proposta: "nada", mudancas: [] });

/** Se a IA deve perguntar algo; reprova tanto a pergunta que falta quanto a que sobra. */
const pergunta = z.boolean().default(false);

export const esquemaCasoExtracao = z
    .object({
        ...base,
        tarefa: z.literal(TarefaIa.EXTRACAO_ORCAMENTO),
        esperado: z.object({
            tem_pedido: z.boolean(),
            orcamentos: z.array(esquemaOrcamentoEsperado),
            pergunta,
            modelo,
        }),
    })
    .refine(({ esperado }) => esperado.tem_pedido === esperado.orcamentos.length > 0, {
        message: "esperado.orcamentos é obrigatório quando tem_pedido é true, e vazio quando é false.",
    });

export const esquemaCasoEdicao = z
    .object({
        ...base,
        tarefa: z.literal(TarefaIa.EDICAO_ORCAMENTO),
        /** Os em montagem primeiro, na ordem em que são numerados. */
        orcamentos_atuais: z.array(esquemaOrcamentoAtual).min(1),
        esperado: z.object({
            intencao: z.enum(["alterar", "confirmar", "novo_orcamento", "outro"]),
            /** Todos os que ficam em montagem depois da alteração, inclusive os que não mudam. */
            orcamentos: z.array(esquemaOrcamentoEsperado),
            /** Números que a confirmação escolhe; vazio vale por todos. */
            confirmados: z.array(z.number().int().positive()).default([]),
            pergunta,
            modelo,
        }),
    })
    .refine(({ esperado }) => (esperado.intencao === "alterar") === esperado.orcamentos.length > 0, {
        message: 'esperado.orcamentos é obrigatório quando a intenção é "alterar", e vazio nas outras.',
    });

const esquemaItemOferta = z.object({
    nome: z.string().min(1),
    unidade: z.string(),
    preco_centavos: z.number().int().nonnegative(),
    /** Presente quando a oferta é trocar o preço de um item do catálogo. */
    preco_atual_centavos: z.number().int().nonnegative().optional(),
});

export const esquemaCasoResposta = z
    .object({
        ...base,
        tarefa: z.literal(TarefaIa.RESPOSTA_CATALOGO),
        oferta: z.array(esquemaItemOferta).min(1),
        esperado: z.object({
            /** Com mais de uma, qualquer delas serve. */
            decisao: z.array(z.enum(["guardar", "recusar", "perguntar", "nada", "outro_assunto"])).min(1),
            /** Itens guardados e o preço de cada um; o que não foi corrigido leva o da oferta. */
            itens: z
                .array(z.object({ item: z.number().int().positive(), preco_centavos: z.number().int() }))
                .default([]),
            tem_outro_pedido: z.boolean().default(false),
        }),
    })
    .refine(({ esperado }) => esperado.decisao.includes("guardar") === esperado.itens.length > 0, {
        message: 'esperado.itens é obrigatório quando a decisão é "guardar", e vazio nas outras.',
    });

const esquemaCandidato = z.object({
    nome: z.string().min(1),
    descricao: z.string().default(""),
    unidade: z.string(),
    preco_centavos: z.number().int().nonnegative(),
    origem: z.enum(["catalogo", "orcamento"]),
    data: z.iso.date(),
});

export const esquemaCasoCorrespondencia = z.object({
    id: base.id,
    ramo: base.ramo,
    objetivo: base.objetivo,
    tarefa: z.literal(TarefaIa.CORRESPONDENCIA_CATALOGO),
    itens: z
        .array(
            z.object({
                descricao: z.string().min(1),
                unidade: z.string(),
                candidatos: z.array(esquemaCandidato).min(1),
                /** Número do candidato certo; 0 quando nenhum serve. */
                esperado: z.number().int().nonnegative(),
            }),
        )
        .min(1),
});

const esquemaGrade = z.object({ nome: z.string().default(""), linhas: z.array(z.array(z.string())).min(1) });

export const esquemaCasoImportacao = z
    .object({
        id: base.id,
        ramo: base.ramo,
        objetivo: base.objetivo,
        tarefa: z.literal(TarefaIa.IMPORTACAO_CATALOGO),
        /** Abas como o leitor as entrega. */
        planilha: z.array(esquemaGrade).min(1).nullable().default(null),
        /** Desenhada como imagem na hora do teste; `nome` é o título em cima da tabela. */
        foto: esquemaGrade
            .extend({ inclinacao: z.number().default(0) })
            .nullable()
            .default(null),
        esperado: z.object({
            colunas_preco: z.array(z.string()),
            itens: z.array(
                z.object({
                    nome: z.array(z.string().min(1)).min(1),
                    unidade: z.union([z.string(), z.array(z.string()).min(1)]),
                    precos_centavos: z.array(z.number().int().positive().nullable()),
                }),
            ),
        }),
    })
    .refine(({ planilha, foto }) => (planilha === null) !== (foto === null), {
        message: "Informe planilha ou foto, uma só.",
    });

export const esquemaCaso = z.union([
    esquemaCasoImportacao,
    esquemaCasoExtracao,
    esquemaCasoEdicao,
    esquemaCasoResposta,
    esquemaCasoCorrespondencia,
]);

export type CasoExtracao = z.infer<typeof esquemaCasoExtracao>;
export type CasoEdicao = z.infer<typeof esquemaCasoEdicao>;
export type CasoResposta = z.infer<typeof esquemaCasoResposta>;
export type CasoCorrespondencia = z.infer<typeof esquemaCasoCorrespondencia>;
export type CasoImportacao = z.infer<typeof esquemaCasoImportacao>;
export type Caso = z.infer<typeof esquemaCaso>;
export type OrcamentoEsperado = z.infer<typeof esquemaOrcamentoEsperado>;

export const TAREFAS_AVALIADAS = [
    TarefaIa.EXTRACAO_ORCAMENTO,
    TarefaIa.EDICAO_ORCAMENTO,
    TarefaIa.RESPOSTA_CATALOGO,
    TarefaIa.CORRESPONDENCIA_CATALOGO,
    TarefaIa.IMPORTACAO_CATALOGO,
] as const;

export type TarefaAvaliada = (typeof TAREFAS_AVALIADAS)[number];
