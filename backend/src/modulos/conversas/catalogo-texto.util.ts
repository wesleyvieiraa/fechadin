import { formatarCentavos, type ItemOfertaCatalogo } from "@fechadin/shared";

import * as ConversaTextoUtil from "./conversa-texto.util";
import * as EntradaIaUtil from "./entrada-ia.util";

export const NAO_GUARDEI = "Certo, não guardei.";

export const DUVIDA = "Fiquei na dúvida sobre o catálogo e não guardei nada.";

export const QUAIS_GUARDAR = "Quais desses preços você quer que eu guarde?";

const montarPreco = (centavos: number, unidade: string) => {
    return `${formatarCentavos(centavos)}${unidade ? ` por ${ConversaTextoUtil.limpar(unidade)}` : ""}`;
};

const montarLinha = (item: ItemOfertaCatalogo) => {
    const { nome, unidade, preco_centavos } = item;
    const anterior =
        item.acao === "atualizar" ? ` (no catálogo está ${formatarCentavos(item.preco_atual_centavos)})` : "";

    return `- ${ConversaTextoUtil.limpar(nome)}: ${montarPreco(preco_centavos, unidade)}${anterior}`;
};

/** Pergunta que vai depois do PDF. `ocultos` são os itens que não couberam na lista. */
export const montarOferta = (itens: ItemOfertaCatalogo[], ocultos = 0): string => {
    const soAtualiza = itens.every(({ acao }) => acao === "atualizar");
    const varios = itens.length > 1;
    const guardar = varios ? "Quer que eu guarde esses preços" : "Quer que eu guarde esse preço";
    const pergunta = soAtualiza
        ? `Quer que eu atualize ${varios ? "esses preços" : "esse preço"} no seu catálogo?`
        : `${guardar} no seu catálogo para os próximos orçamentos?`;

    return [
        pergunta,
        itens.map(montarLinha).join("\n"),
        ocultos > 0 && "Os outros itens você pode incluir pela tela do catálogo.",
    ]
        .filter(Boolean)
        .join("\n");
};

export const montarGuardados = (itens: ItemOfertaCatalogo[]): string => {
    const linhas = itens.map(({ nome, unidade, preco_centavos }) => {
        return `- ${ConversaTextoUtil.limpar(nome)}: ${montarPreco(preco_centavos, unidade)}`;
    });

    return `Guardei no seu catálogo:\n${linhas.join("\n")}`;
};

/** O catálogo mudou depois da pergunta: mostra como está agora e pergunta de novo. */
export const montarConflitos = (itens: ItemOfertaCatalogo[]): string => {
    return `Seu catálogo mudou depois que perguntei, então não mexi. ${montarOferta(itens)}`;
};

/** O mesmo que `montarConflitos`, sem perguntar, para quando a conversa já segue com outro pedido. */
export const montarNaoGuardados = (itens: ItemOfertaCatalogo[]): string => {
    const nomes = itens.map(({ nome }) => ConversaTextoUtil.limpar(nome)).join(", ");

    return `Seu catálogo mudou depois que perguntei, então não mexi em: ${nomes}.`;
};

/** Entra depois das mensagens, para a parte do catálogo não virar item nem mudança no orçamento. */
export const NOTA_ATENDIDO =
    "\n\n<catalogo_atendido>\nA parte das mensagens que fala de guardar preços no catálogo já foi atendida por outra parte do sistema. Trate só do resto e não fale do catálogo no recado.\n</catalogo_atendido>";

/** Oferta como a IA lê, com os itens numerados e os preços em reais. */
export const descreverOferta = (itens: ItemOfertaCatalogo[]): string => {
    const descritos = itens.map((item, i) => ({
        item: i + 1,
        acao: item.acao,
        nome: item.nome,
        unidade: item.unidade,
        preco_reais: item.preco_centavos / 100,
        ...(item.acao === "atualizar" && { preco_atual_reais: item.preco_atual_centavos / 100 }),
    }));

    return `<oferta>\n${EntradaIaUtil.proteger(JSON.stringify(descritos, null, 1))}\n</oferta>\n\n`;
};
