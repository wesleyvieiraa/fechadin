import {
    type AlteracaoModelo,
    type AparenciaOrcamento,
    DirecaoMensagem,
    type FormatoPdf,
    StatusMidia,
    TipoMidia,
} from "@fechadin/shared";

import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import type { ImagemIa } from "../../integracoes/ia/ia";
import * as ImagemUtil from "../midias/imagem.util";
import * as ComandoUtil from "./comando.util";
import type { MensagemPendente } from "./conversa.util";

const MAXIMO_IMAGENS = 12;
const LIMITE_TEXTO = 80_000;
const LIMITE_TEXTO_HISTORICO = 4_000;

export type Midia = MensagemPendente["midias"][number];

/** O que a montagem do texto lê de cada mensagem; os evals montam o mesmo texto sem passar pelo banco. */
export type MensagemTexto = Pick<MensagemPendente, "texto"> & {
    midias: Pick<Midia, "status" | "tipo" | "texto" | "url" | "nome_arquivo">[];
};

/** Impede que o conteúdo feche a marca em que vai e se passe por outra parte do pedido. */
export const proteger = (texto: string): string => texto.replace(/<(?=\/?[a-z_]+[\s>])/gi, "< ");

/** Fotos e páginas lidas, sem as fotos repetidas, até o limite por pedido. */
export const selecionarImagens = (pendentes: MensagemPendente[]): Midia[] => {
    const prontas = pendentes
        .flatMap(({ midias }) => midias)
        .filter(({ status, chave, hash }) => status === StatusMidia.PRONTA && chave && hash);
    const repetida = (imagem: Midia, i: number) => {
        return prontas.slice(0, i).some((anterior) => ImagemUtil.saoParecidas(anterior.hash!, imagem.hash!));
    };

    return prontas
        .filter((imagem, i) => imagem.tipo === TipoMidia.PAGINA || !repetida(imagem, i))
        .slice(0, MAXIMO_IMAGENS);
};

export const carregarImagens = (imagens: Midia[]): Promise<ImagemIa[]> => {
    return Promise.all(
        imagens.map(async ({ chave, mime }) => ({ conteudo: await ArmazenamentoUtil.ler(chave!), mime })),
    );
};

const descreverMidia = (midia: MensagemTexto["midias"][number]): string => {
    if (midia.status !== StatusMidia.PRONTA || !midia.texto) {
        return "";
    }

    if (midia.tipo === TipoMidia.AUDIO) {
        return `(áudio transcrito) ${proteger(midia.texto)}`;
    }

    const origem = (midia.url ?? midia.nome_arquivo ?? "documento").replace(/["<>]/g, "");

    return `<arquivo origem="${origem}">\n${proteger(midia.texto)}\n</arquivo>`;
};

/** Textos, transcrições e arquivos, na ordem em que chegaram. */
export const montarMensagens = (pendentes: MensagemTexto[]): string => {
    const partes = pendentes.flatMap(({ texto, midias }) => [
        ComandoUtil.identificar(texto) === "pronto" ? "" : proteger(texto),
        ...midias.map(descreverMidia),
    ]);

    return `<mensagens>\n${partes.filter(Boolean).join("\n").slice(0, LIMITE_TEXTO)}\n</mensagens>`;
};

/** Mensagem já respondida ou resposta do sistema, para a IA entender a que as novas se referem. */
export type MensagemAnterior = MensagemTexto & { direcao: DirecaoMensagem; documento: boolean };

/** Últimas mensagens dos dois lados, na ordem; vazio quando não há nenhuma. */
export const montarHistorico = (anteriores: MensagemAnterior[]): string => {
    const falas = anteriores.flatMap(({ direcao, documento, texto, midias }) => {
        const conteudo = [documento ? "(PDF do orçamento)" : "", proteger(texto), ...midias.map(descreverMidia)]
            .filter(Boolean)
            .join("\n")
            .slice(0, LIMITE_TEXTO_HISTORICO);

        return conteudo ? [`${direcao === DirecaoMensagem.ENTRADA ? "Prestador" : "FechaDin"}: ${conteudo}`] : [];
    });

    return falas.length > 0 ? `<conversa_anterior>\n${falas.join("\n\n")}\n</conversa_anterior>\n\n` : "";
};

export type ModeloDescrito = Omit<AparenciaOrcamento, "logo_url"> & {
    formato_envio: FormatoPdf;
    tem_logo: boolean;
    /** Cor mais presente no logo. */
    cor_logo: string | null;
    cor_anterior: string | null;
};

/**
 * Aparência atual dos PDFs e o que espera a resposta da pessoa: a proposta de mudança ou a oferta de refazer o
 * orçamento de número `ofertaRefazer`.
 */
export const montarModelo = (
    atual: ModeloDescrito,
    alteracao: AlteracaoModelo | null,
    ofertaRefazer: number | null = null,
): string => {
    const proposta = alteracao && {
        ...alteracao.dados,
        ...(alteracao.logo_chave !== undefined && { tem_logo: alteracao.logo_chave !== null }),
    };

    return `<modelo_atual>\n${JSON.stringify({ ...atual, proposta, oferta_refazer: ofertaRefazer })}\n</modelo_atual>\n\n`;
};

/** Entrada da edição: os orçamentos atuais, já descritos para a IA, o histórico e as mensagens novas. */
export const montarEdicao = (
    orcamentosAtuais: string,
    anteriores: MensagemAnterior[],
    pendentes: MensagemTexto[],
): string => {
    const atuais = `<orcamentos_atuais>\n${proteger(orcamentosAtuais)}\n</orcamentos_atuais>`;

    return `${atuais}\n\n${montarHistorico(anteriores)}${montarMensagens(pendentes)}`;
};

/** Aviso com o nome do que veio e não deu para ler. */
export const avisarIlegiveis = (pendentes: MensagemPendente[]): string[] => {
    const nomes = pendentes
        .flatMap(({ midias }) => midias)
        .filter(({ status }) => status !== StatusMidia.PRONTA)
        .map(({ tipo, url, nome_arquivo }) => {
            return url ?? nome_arquivo ?? (tipo === TipoMidia.AUDIO ? "um áudio" : "uma imagem");
        });

    return nomes.length > 0 ? [`Não consegui ler: ${nomes.join(", ")}.`] : [];
};

export const temConteudo = (pendentes: MensagemPendente[]): boolean => {
    return pendentes.some(
        ({ texto, midias }) => Boolean(texto) || midias.some(({ status }) => status === StatusMidia.PRONTA),
    );
};
