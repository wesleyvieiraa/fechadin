import {
    formatarCentavos,
    formatarNumeroOrcamento,
    formatarQuantidade,
    type RascunhoOrcamento,
} from "@fechadin/shared";

import { env } from "../../config/env";
import * as RascunhoUtil from "./rascunho.util";

const MAXIMO_ITENS_RESUMO = 40;

export const RECEBIDO = "Recebi! Montando seu orçamento...";

export const AJUDA =
    "Me conte o serviço que eu monto o orçamento: cliente, itens, medidas e valores. Pode ser texto, áudio, foto, PDF ou link. Quando terminar, mande *pronto*.";

export const SEM_CONTEUDO =
    "Não consegui ler o que você mandou. Pode escrever ou mandar um áudio com os itens e os valores?";

export const FALHA =
    "Tive um problema para montar seu orçamento. Espere um minuto e mande *pronto* para eu tentar de novo.";

export const FALHA_PDF = `Tive um problema para gerar o PDF. Seu orçamento está salvo: abra em ${env.APP_URL} e peça o PDF de novo.`;

export const RASCUNHO_DESCARTADO = "Certo, descartei. Quando quiser, mande outro orçamento.";

export const SEM_ACESSO = {
    cadastro: `Oi! Aqui é o FechaDin. Eu transformo suas mensagens em orçamento com a sua marca. Crie sua conta em ${env.LANDING_URL} e me mande o primeiro.`,
    assinatura: `Sua assinatura do FechaDin está parada. Regularize em ${env.APP_URL}/ajustes/assinatura para continuar fazendo orçamentos.`,
};

export type MotivoSemAcesso = keyof typeof SEM_ACESSO;

/** Tira a formatação do WhatsApp do que veio da pessoa, para não quebrar o negrito do resumo. */
const limpar = (texto: string) => texto.replace(/[*_~`]/g, "");

const listar = (partes: string[]): string => {
    return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : (partes[0] ?? "");
};

/** Uma pergunta só, com tudo o que falta. */
export const montarPergunta = (rascunho: RascunhoOrcamento, avisos: string[]): string => {
    const faltas = RascunhoUtil.listarFaltas(rascunho);
    const semPreco = rascunho.itens.flatMap((item, i) =>
        item.valor_unitario_centavos === null ? [`${i + 1}. ${limpar(item.descricao)}`] : [],
    );
    const outras = listar(
        [
            faltas.cliente && "o nome do cliente",
            faltas.pagamento && "a forma de pagamento",
            faltas.validade && "por quantos dias o orçamento vale",
        ].filter((parte) => typeof parte === "string"),
    );

    if (faltas.itens) {
        return [...avisos, "O orçamento está sem itens. O que entra nele?"].join("\n\n");
    }

    return [
        ...avisos,
        semPreco.length > 0 && `Falta o preço de:\n${semPreco.join("\n")}`,
        outras && `${semPreco.length > 0 ? "Me diga também" : "Só falta"} ${outras}.`,
    ]
        .filter(Boolean)
        .join("\n\n");
};

const montarLinhaItem = (item: RascunhoOrcamento["itens"][number], posicao: number): string => {
    const total = formatarCentavos(RascunhoUtil.calcularItem(item));
    const medida =
        item.quantidade === 1 && !item.unidade
            ? ""
            : ` (${formatarQuantidade(item.quantidade, item.unidade)} x ${formatarCentavos(item.valor_unitario_centavos ?? 0)})`;

    return `${posicao}. ${limpar(item.descricao)}${medida}: ${total}`;
};

/** Resumo do rascunho completo, com o pedido de confirmação. */
export const montarResumo = (rascunho: RascunhoOrcamento, avisos: string[]): string => {
    const { subtotal_centavos, desconto_centavos, total_centavos } = RascunhoUtil.calcularTotais(rascunho);
    const itens = rascunho.itens.slice(0, MAXIMO_ITENS_RESUMO).map((item, i) => montarLinhaItem(item, i + 1));
    const ocultos = rascunho.itens.length - itens.length;

    return [
        ...avisos,
        `*Orçamento para ${limpar(rascunho.cliente.nome)}*`,
        [...itens, ocultos > 0 && `e mais ${ocultos} itens`].filter(Boolean).join("\n"),
        [
            desconto_centavos > 0 && `Subtotal: ${formatarCentavos(subtotal_centavos)}`,
            desconto_centavos > 0 && `Desconto: ${formatarCentavos(desconto_centavos)}`,
            `*Total: ${formatarCentavos(total_centavos)}*`,
        ]
            .filter(Boolean)
            .join("\n"),
        [
            `Pagamento: ${limpar(rascunho.pagamento ?? "")}`,
            `Validade: ${rascunho.validade_dias} ${rascunho.validade_dias === 1 ? "dia" : "dias"}`,
            rascunho.observacoes && `Observações: ${limpar(rascunho.observacoes)}`,
        ]
            .filter(Boolean)
            .join("\n"),
        "Confere? Responda *1* para gerar ou diga o que mudar.",
    ].join("\n\n");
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
