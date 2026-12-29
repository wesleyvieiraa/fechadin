import { NaturezaPost, TarefaIa, TipoBlocoPost, TipoSugestaoPost } from "@fechadin/shared";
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
    /** Sobre o item inteiro, não por unidade. */
    desconto_reais: numero,
    desconto_percentual: numero,
    /** Preço por unidade depois do desconto, quando a pessoa disse o preço final e não o desconto. */
    valor_com_desconto_reais: numero,
});

const esquemaCondicoes = z.object({
    pagamento: texto,
    validade_dias: numero,
    observacoes: texto,
    desconto_reais: numero,
    desconto_percentual: numero,
});

/** O que a pessoa lê além do resumo, que é montado no código. */
const esquemaFala = z.object({ recado: texto, pergunta: texto });

/**
 * Mudanças na aparência do PDF. Sem campos anuláveis, para caber no limite de uniões da Anthropic; o valor é
 * conferido no código, que conhece o plano e os limites de cada campo. Os nomes não podem repetir os de um texto
 * anulável do mesmo schema: `EsquemaAnthropicUtil` troca `""` por `null` pelo nome do campo.
 */
const esquemaModelo = z.object({
    proposta: z.enum(["nada", "confirma", "recusa"]),
    mudancas: z.array(
        z.object({
            campo: z.enum([
                "logo",
                "cor_principal",
                "cor_secundaria",
                "layout",
                "fonte",
                "mostrar",
                "esconder",
                "formato_envio",
            ]),
            valor: z.string(),
            nome_cor: z.string(),
        }),
    ),
});

export type RespostaModelo = z.infer<typeof esquemaModelo>;

/**
 * Pagamento em partes que o sistema sabe cobrar. Sem campos anuláveis, pelo mesmo motivo de `esquemaModelo`, e com
 * `rotulo` porque `descricao` e `nome` já são anuláveis em outros objetos: 0 e "" são "não disse".
 */
const esquemaCobranca = z.object({
    etapas: z.array(z.object({ rotulo: z.string(), percentual: z.number(), valor_reais: z.number() })),
    metodos: z.array(z.enum(["pix", "boleto", "cartao", "outro"])),
    parcelas_cartao: z.number(),
    taxa_cartao: z.enum(["empresa", "cliente", "nao_dita"]),
});

const esquemaOrcamento = z.object({
    titulo: texto,
    cliente: esquemaCliente,
    itens: z.array(esquemaItem),
    ...esquemaCondicoes.shape,
    parcelas: numero,
    /** Sobre o total; 0 quando a pessoa disse que é sem juros e `null` quando não disse a taxa. */
    acrescimo_percentual: numero,
    cobranca: esquemaCobranca,
});

/** Orçamento em que a operação mexe, pela numeração enviada à IA; as cópias continuam a contagem. */
const alvo = { orcamento: z.number() };

/**
 * Sem `oneOf`: a OpenAI só aceita `anyOf`, que é o que `z.union` gera. O `tipo` vem primeiro em todas porque o
 * modelo escreve os campos nesta ordem: com ele depois, a operação é escolhida antes de ser pensada.
 */
const esquemaOperacao = z.union([
    /**
     * As duas num formato só: separadas, a Anthropic recusa a edição inteira com 400 ("compiled grammar is too
     * large"). Em "adicionar_item", `item` é 0.
     */
    z.object({
        tipo: z.enum(["adicionar_item", "alterar_item"]),
        ...alvo,
        item: z.number(),
        ...esquemaItem.shape,
        descricao: texto,
    }),
    z.object({ tipo: z.literal("remover_item"), ...alvo, item: z.number() }),
    z.object({ tipo: z.literal("alterar_cliente"), ...alvo, ...esquemaCliente.shape }),
    z.object({ tipo: z.literal("alterar_condicoes"), ...alvo, ...esquemaCondicoes.shape }),
    /** Separada das condições, e sem campos anuláveis, para a edição caber no limite de uniões da Anthropic. */
    z.object({
        tipo: z.literal("alterar_parcelas"),
        ...alvo,
        parcelas: z.number(),
        acrescimo_percentual: z.number(),
    }),
    z.object({ tipo: z.literal("alterar_cobranca"), ...alvo, ...esquemaCobranca.shape }),
    z.object({
        tipo: z.literal("copiar_orcamento"),
        origem: z.number(),
        /** Número que as outras operações usam para mexer na cópia. */
        copia: z.number(),
        titulo_origem: texto,
        titulo_copia: texto,
    }),
    z.object({ tipo: z.literal("remover_orcamento"), ...alvo }),
]);

export type OperacaoIa = z.infer<typeof esquemaOperacao>;

/** Todos os campos em todo bloco: uma união por tipo gastaria o limite de uniões da Anthropic. */
const esquemaConteudoPost = z.object({
    titulo: z.string(),
    descricao: z.string(),
    resumo: z.string(),
    blocos: z.array(z.object({ tipo: z.enum(TipoBlocoPost), texto: z.string(), itens: z.array(z.string()) })),
});

export type ConteudoPostIa = z.infer<typeof esquemaConteudoPost>;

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
            orcamentos: z.array(esquemaOrcamento),
            modelo: esquemaModelo,
            ...esquemaFala.shape,
        }),
    },
    [TarefaIa.EDICAO_ORCAMENTO]: {
        raciocinio: "low",
        esquema: z.object({
            intencao: z.enum(["alterar", "confirmar", "novo_orcamento", "outro"]),
            operacoes: z.array(esquemaOperacao),
            /** Só em "confirmar": os orçamentos a gerar; vazio vale por todos. */
            confirmados: z.array(z.number()),
            modelo: esquemaModelo,
            ...esquemaFala.shape,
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
    [TarefaIa.CORRESPONDENCIA_CATALOGO]: {
        raciocinio: "low",
        esquema: z.object({
            /** `candidato` é 0 quando nenhum serve. */
            correspondencias: z.array(z.object({ item: z.number(), candidato: z.number() })),
        }),
    },
    [TarefaIa.RESPOSTA_CATALOGO]: {
        raciocinio: "low",
        esquema: z.object({
            decisao: z.enum(["guardar", "recusar", "perguntar", "nada", "outro_assunto"]),
            itens: z.array(z.object({ item: z.number(), preco_reais: numero })),
            tem_outro_pedido: z.boolean(),
            ...esquemaFala.shape,
        }),
    },
    [TarefaIa.IMPORTACAO_CATALOGO]: {
        raciocinio: "low",
        esquema: z.object({
            /** Só na planilha: onde está cada dado. As colunas começam em 1, e 0 é nenhuma. */
            abas: z.array(
                z.object({
                    aba: z.number(),
                    nome: z.array(z.number()),
                    descricao: z.array(z.number()),
                    unidade: z.number(),
                    /** Unidade que vale para a aba toda; vazia quando há coluna ou não dá para saber. */
                    unidade_fixa: z.string(),
                    precos: z.array(z.object({ coluna: z.number(), rotulo: z.string() })),
                }),
            ),
            /** Só na foto: os rótulos dos preços e, em cada item, um valor por rótulo; 0 é sem preço. */
            colunas_preco: z.array(z.string()),
            itens: z.array(
                z.object({
                    nome: z.string(),
                    descricao: z.string(),
                    unidade: z.string(),
                    precos_reais: z.array(z.number()),
                }),
            ),
        }),
    },
    [TarefaIa.REDACAO_POST]: {
        raciocinio: "low",
        esquema: z.object({
            ...esquemaConteudoPost.shape,
            endereco: z.string(),
            natureza: z.enum(NaturezaPost),
            afirmacoes: z.array(z.string()),
        }),
    },
    [TarefaIa.REVISAO_POST]: {
        raciocinio: "low",
        esquema: z.object({
            tipo: z.enum(TipoSugestaoPost),
            motivo: z.string(),
            trecho: z.string(),
            /** Caminho do site; vazio fora de "juntar" e "arquivar". */
            destino: z.string(),
            conteudo: esquemaConteudoPost,
            afirmacoes: z.array(z.string()),
        }),
    },
} satisfies Partial<Record<TarefaIa, { raciocinio: RaciocinioIa; esquema: z.ZodType }>>;

export type TarefaObjeto = keyof typeof TAREFAS_IA;

export type SaidaIa<Tarefa extends TarefaObjeto> = z.infer<(typeof TAREFAS_IA)[Tarefa]["esquema"]>;
