import {
    calcularParcelamento,
    formatarCentavos,
    formatarNumeroOrcamento,
    formatarParcelamento,
    formatarQuantidade,
    type ItemRascunho,
    type RascunhoConversa,
    type RascunhoOrcamento,
} from "@fechadin/shared";

import { env } from "../../config/env";
import * as NomeItemUtil from "../catalogo/nome-item.util";
import * as RascunhoUtil from "./rascunho.util";

const MAXIMO_ITENS_RESUMO = 40;
const LIMITE_FALA = 400;

export const RECEBIDO = "Recebi! Montando seu orçamento...";

/** No lugar do anterior quando já há orçamento gerado: a mensagem pode ser só um ajuste ou uma dúvida. */
export const RECEBIDO_AJUSTE = "Recebi! Só um instante.";

export const AJUDA =
    "Me conte o serviço que eu monto o orçamento: cliente, itens, medidas e valores. Pode ser texto, áudio, foto, PDF ou link. Quando terminar, mande *pronto*.";

export const SEM_CONTEUDO =
    "Não consegui ler o que você mandou. Pode escrever ou mandar um áudio com os itens e os valores?";

export const FALHA =
    "Tive um problema para montar seu orçamento. Espere um minuto e mande *pronto* para eu tentar de novo.";

export const FALHA_PDF = `Tive um problema para gerar o PDF. Seu orçamento está salvo: abra em ${env.APP_URL} e peça o PDF de novo.`;

export const RASCUNHO_DESCARTADO = "Certo, descartei. Quando quiser, mande outro orçamento.";

export const O_QUE_MUDAR =
    "Tudo bem, ainda não gerei. O que você quer mudar? Se não precisar mais, mande *cancelar* que eu descarto.";

export const DISPONIVEL = "Certo! Para mudar algo ou fazer outro orçamento, é só dizer.";

export const SEM_ACESSO = {
    cadastro: `Oi! Aqui é o FechaDin. Eu transformo suas mensagens em orçamento com a sua marca. Crie sua conta em ${env.LANDING_URL} e me mande o primeiro.`,
    assinatura: `Sua assinatura do FechaDin está parada. Regularize em ${env.APP_URL}/ajustes/assinatura para continuar fazendo orçamentos.`,
};

export type MotivoSemAcesso = keyof typeof SEM_ACESSO;

/** Tira a formatação do WhatsApp do que veio da pessoa, para não quebrar o negrito do resumo. */
export const limpar = (texto: string) => texto.replace(/[*_~`]/g, "");

const listar = (partes: string[]): string => {
    return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : (partes[0] ?? "");
};

/**
 * Fala escrita pela IA, pronta para o WhatsApp; `null` quando está vazia ou traz um link, que poderia ter vindo de
 * um documento ou página de terceiros.
 */
export const prepararFala = (texto: string | null): string | null => {
    const fala = limpar(texto ?? "")
        .replaceAll("\u2014", "-")
        .trim()
        .slice(0, LIMITE_FALA);

    return fala && !/https?:|www\./i.test(fala) ? fala : null;
};

/** "Sem pintura", ou "Orçamento 2" quando o rascunho não tem título. */
const nomear = ({ titulo }: RascunhoConversa, i: number) => limpar(titulo) || `Orçamento ${i + 1}`;

/** Uma pergunta só, com tudo o que falta em todos os rascunhos. */
export const montarPergunta = (abertos: RascunhoConversa[], avisos: string[]): string => {
    const varios = abertos.length > 1;
    const faltas = abertos.map(({ rascunho }) => RascunhoUtil.listarFaltas(rascunho));
    const falta = (campo: "cliente" | "pagamento" | "validade") => faltas.some((lista) => lista[campo]);
    const semPreco = abertos.flatMap(({ rascunho }) =>
        rascunho.itens.flatMap((item, i) =>
            item.valor_unitario_centavos === null ? [`${varios ? "-" : `${i + 1}.`} ${limpar(item.descricao)}`] : [],
        ),
    );
    const semItens = abertos.flatMap((aberto, i) => (faltas[i]!.itens ? [nomear(aberto, i)] : []));
    const outras = listar(
        [
            falta("cliente") && "o nome do cliente",
            falta("pagamento") && "a forma de pagamento",
            falta("validade") && "por quantos dias o orçamento vale",
        ].filter((parte) => typeof parte === "string"),
    );

    if (semItens.length > 0) {
        const quais = varios ? `Sem itens: ${listar(semItens)}.` : "O orçamento está sem itens.";

        return [...avisos, `${quais} O que entra nele?`].join("\n\n");
    }

    return [
        ...avisos,
        semPreco.length > 0 && `Falta o preço de:\n${[...new Set(semPreco)].join("\n")}`,
        outras && `${semPreco.length > 0 ? "Me diga também" : "Só falta"} ${outras}.`,
    ]
        .filter(Boolean)
        .join("\n\n");
};

const temPrecoAchado = ({ origem_preco, valor_unitario_centavos }: ItemRascunho): boolean => {
    return origem_preco?.preco_centavos === valor_unitario_centavos;
};

/** De onde veio o preço, com o nome do catálogo quando a pessoa chamou o item de outro jeito. */
const montarOrigem = (item: ItemRascunho): string => {
    const { origem_preco, descricao } = item;

    if (!origem_preco || !temPrecoAchado(item)) {
        return "informado por você";
    }

    if (origem_preco.tipo === "orcamento") {
        return `do orçamento ${formatarNumeroOrcamento(origem_preco.numero)}`;
    }

    const mesmoNome = NomeItemUtil.normalizarNome(origem_preco.nome) === NomeItemUtil.normalizarNome(descricao);

    return mesmoNome ? "do catálogo" : `do catálogo, ${limpar(origem_preco.nome)}`;
};

const montarLinhaItem = (item: ItemRascunho, marcador: string, comOrigem: boolean): string => {
    const { valor_centavos, desconto_centavos, total_centavos } = RascunhoUtil.calcularItem(item);
    const total =
        desconto_centavos > 0
            ? `~${formatarCentavos(valor_centavos)}~ *${formatarCentavos(total_centavos)}*`
            : formatarCentavos(total_centavos);
    const medida =
        item.quantidade === 1 && !item.unidade
            ? ""
            : ` (${formatarQuantidade(item.quantidade, item.unidade)} x ${formatarCentavos(item.valor_unitario_centavos ?? 0)})`;

    const origem = comOrigem ? ` - ${montarOrigem(item)}` : "";

    return `${marcador} ${limpar(item.descricao)}${medida}: ${total}${origem}`;
};

const montarItens = ({ itens }: RascunhoOrcamento, maximo: number, numerar: boolean): string => {
    // Quando a própria pessoa disse todos os preços, a origem só repetiria isso em cada linha.
    const comOrigem = itens.some((item) => item.origem_preco && temPrecoAchado(item));
    const visiveis = itens
        .slice(0, maximo)
        .map((item, i) => montarLinhaItem(item, numerar ? `${i + 1}.` : "-", comOrigem));
    const ocultos = itens.length - visiveis.length;

    return [...visiveis, ocultos > 0 && `e mais ${ocultos} itens`].filter(Boolean).join("\n");
};

const PAGAMENTO_PELO_LINK = "Depois de aprovar, seu cliente paga pelo link do orçamento.";

const PAGAMENTO_DO_COSTUME = "Usei o pagamento que você mais costuma fazer. Se neste for diferente, é só dizer.";

const montarCondicoes = (rascunho: RascunhoOrcamento): string => {
    const { pagamento, pagamento_do_costume, validade_dias, observacoes } = rascunho;
    const parcelamento = calcularParcelamento(RascunhoUtil.calcularTotais(rascunho).total_centavos, rascunho);

    return [
        `Pagamento: ${limpar(RascunhoUtil.juntarLinhas(pagamento ?? ""))}`,
        parcelamento && `Parcelado: ${formatarParcelamento(parcelamento)}`,
        `Validade: ${validade_dias} ${validade_dias === 1 ? "dia" : "dias"}`,
        observacoes && `Observações: ${limpar(observacoes)}`,
        RascunhoUtil.cobraPeloLink(rascunho) && `\n${PAGAMENTO_PELO_LINK}`,
        pagamento_do_costume && `\n${PAGAMENTO_DO_COSTUME}`,
    ]
        .filter(Boolean)
        .join("\n");
};

const montarResumoUnico = (rascunho: RascunhoOrcamento): string[] => {
    const { subtotal_centavos, desconto_centavos, total_centavos } = RascunhoUtil.calcularTotais(rascunho);

    return [
        `*Orçamento para ${limpar(rascunho.cliente.nome)}*`,
        montarItens(rascunho, MAXIMO_ITENS_RESUMO, true),
        [
            desconto_centavos > 0 && `Subtotal: ${formatarCentavos(subtotal_centavos)}`,
            desconto_centavos > 0 && `Desconto: ${formatarCentavos(desconto_centavos)}`,
            `*Total: ${formatarCentavos(total_centavos)}*`,
        ]
            .filter(Boolean)
            .join("\n"),
        montarCondicoes(rascunho),
    ];
};

/** Um bloco por orçamento, com o total no título; o que é igual em todos aparece uma vez só. */
const montarResumoVarios = (abertos: RascunhoConversa[]): string[] => {
    const clientes = new Set(abertos.map(({ rascunho }) => limpar(rascunho.cliente.nome)));
    const condicoes = new Set(abertos.map(({ rascunho }) => montarCondicoes(rascunho)));
    const maximo = Math.floor(MAXIMO_ITENS_RESUMO / abertos.length);
    const blocos = abertos.map((aberto, i) => {
        const { rascunho, titulo } = aberto;
        const { desconto_centavos, total_centavos } = RascunhoUtil.calcularTotais(rascunho);
        const partes = [clientes.size > 1 ? limpar(rascunho.cliente.nome) : "", limpar(titulo)].filter(Boolean);
        const repetido = partes.length > 1 && partes[0]!.toLowerCase() === partes[1]!.toLowerCase();
        const nome = (repetido ? partes.slice(0, 1) : partes).join(", ");

        return [
            `*${i + 1}. ${nome || nomear(aberto, i)}: ${formatarCentavos(total_centavos)}*`,
            montarItens(rascunho, maximo, false),
            desconto_centavos > 0 && `Desconto: ${formatarCentavos(desconto_centavos)}`,
            condicoes.size > 1 && montarCondicoes(rascunho),
        ]
            .filter(Boolean)
            .join("\n");
    });

    return [
        `*${abertos.length} orçamentos${clientes.size === 1 ? ` para ${[...clientes][0]}` : ""}*`,
        ...blocos,
        ...(condicoes.size === 1 ? condicoes : []),
    ];
};

/** Termina o que foi dito sem repetir o resumo, que a pessoa já recebeu. */
export const PEDIR_CONFIRMACAO = "Posso gerar o PDF? Se quiser mudar algo, é só me falar.";

const montarConfirmacao = (abertos: RascunhoConversa[]): string => {
    if (abertos.length === 1) {
        return PEDIR_CONFIRMACAO;
    }

    const novos = abertos.filter(({ orcamento_id }) => orcamento_id === null).length;
    const cota = novos > 1 ? `Cada um sai no seu PDF e os ${novos} contam no seu plano.\n` : "";

    return `${cota}Posso gerar os ${abertos.length}? Se quiser só um ou mudar algo, é só me falar.`;
};

/** Resumo dos rascunhos completos. Termina na `pergunta`, quando há uma, ou no pedido de confirmação. */
export const montarResumo = (abertos: RascunhoConversa[], avisos: string[], pergunta: string | null = null): string => {
    const resumo = abertos.length === 1 ? montarResumoUnico(abertos[0]!.rascunho) : montarResumoVarios(abertos);

    return [...avisos, ...resumo, pergunta ?? montarConfirmacao(abertos)].join("\n\n");
};

/** Lembra do que ficou em montagem depois que só uma parte foi gerada. */
export const montarRestantes = (abertos: RascunhoConversa[]): string => {
    const nomes = abertos.map((aberto, i) => {
        const total = formatarCentavos(RascunhoUtil.calcularTotais(aberto.rascunho).total_centavos);

        return `- ${nomear(aberto, i)}: ${total}`;
    });

    return `Ainda não gerei:\n${nomes.join("\n")}\n\nQuer que eu gere também? Se não precisar mais, mande *cancelar*.`;
};

type DadosLegenda = { numero: number; cliente_nome: string; total_centavos: number; link: string | null };

/** Texto que acompanha o PDF. */
export const montarLegenda = ({ numero, cliente_nome, total_centavos, link }: DadosLegenda): string => {
    return [
        `Orçamento ${formatarNumeroOrcamento(numero)} para ${limpar(cliente_nome)}: ${formatarCentavos(total_centavos)}.`,
        link && `Link para seu cliente ver e aprovar:\n${link}`,
        "Quer mudar algo? É só dizer.",
    ]
        .filter(Boolean)
        .join("\n\n");
};
