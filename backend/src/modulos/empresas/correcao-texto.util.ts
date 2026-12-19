import { type DadosCorrecaoTexto, ESQUEMAS_CAMPO_CORRIGIDO, type TextoCorrigido } from "@fechadin/shared";

import * as IaUtil from "../../integracoes/ia/ia.util";
import { ErroApi } from "../../utils/erros";

/** Parte do texto que pode mudar, sem contar acento, maiúscula, pontuação e espaço. */
const MUDANCA_MAXIMA = 0.25;
/** Em texto curto, uma ou duas letras trocadas já passariam da proporção. */
const MUDANCA_MINIMA_CARACTERES = 3;

/** Identificadores com letras e números (chave aleatória), e-mails e sequências longas de dígitos. */
const DADOS_SENSIVEIS =
    /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[^\s@]+@[^\s@]+\.[a-z]{2,}|\+?\(?\d(?:[\s().\-/]{0,2}\d){7,}/gi;

/** Troca os dados sensíveis por marcas `[DADOn]` e devolve a função que os põe de volta. */
export const ocultarDados = (texto: string) => {
    const dados: string[] = [];
    const oculto = texto.replace(DADOS_SENSIVEIS, (dado) => `[DADO${dados.push(dado)}]`);

    /** `null` quando alguma marca sumiu, foi repetida ou inventada. */
    const restaurar = (corrigido: string): string | null => {
        const marcas = corrigido.match(/\[DADO\d+\]/g) ?? [];
        const intactas = marcas.length === dados.length && dados.every((_, i) => marcas[i] === `[DADO${i + 1}]`);

        return intactas ? corrigido.replace(/\[DADO(\d+)\]/g, (_, numero) => dados[Number(numero) - 1]!) : null;
    };

    return { oculto, restaurar };
};

const normalizar = (texto: string): string => {
    return texto
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
};

/** Distância de edição de Levenshtein entre os dois textos. */
const medirDistancia = (origem: string, destino: string): number => {
    let linha = Array.from({ length: destino.length + 1 }, (_, i) => i);

    for (let i = 1; i <= origem.length; i++) {
        const proxima = [i];

        for (let j = 1; j <= destino.length; j++) {
            const troca = linha[j - 1]! + (origem[i - 1] === destino[j - 1] ? 0 : 1);

            proxima.push(Math.min(troca, linha[j]! + 1, proxima[j - 1]! + 1));
        }

        linha = proxima;
    }

    return linha[destino.length]!;
};

const extrairNumeros = (texto: string) => (texto.match(/\d+(?:[.,]\d+)*|%/g) ?? []).join(" ");

const contarLinhas = (texto: string) => texto.split("\n").length;

/** Diz se a mudança é só de escrita: mesmos números, mesmas linhas e quase as mesmas letras. */
export const preservaConteudo = (original: string, corrigido: string): boolean => {
    const origem = normalizar(original);
    const limite = Math.max(MUDANCA_MINIMA_CARACTERES, origem.length * MUDANCA_MAXIMA);

    return (
        extrairNumeros(original) === extrairNumeros(corrigido) &&
        contarLinhas(original) === contarLinhas(corrigido) &&
        medirDistancia(origem, normalizar(corrigido)) <= limite
    );
};

/** Devolve o texto revisado, ou o próprio original quando a revisão mudaria o conteúdo. Lança 503 sem a IA. */
export const corrigir = async (empresaId: string, { campo, texto }: DadosCorrecaoTexto): Promise<TextoCorrigido> => {
    if (!texto) {
        return { texto };
    }

    const { oculto, restaurar } = ocultarDados(texto);
    const resposta = await IaUtil.executar(
        "correcao_texto",
        { texto: `<texto>\n${oculto}\n</texto>` },
        { empresa_id: empresaId },
    ).catch(() => {
        throw new ErroApi(503, "Não deu para revisar o texto agora.");
    });
    const revisado = ESQUEMAS_CAMPO_CORRIGIDO[campo].safeParse(restaurar(resposta.texto));

    return { texto: revisado.success && preservaConteudo(texto, revisado.data) ? revisado.data : texto };
};
