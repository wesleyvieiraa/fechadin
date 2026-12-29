import {
    esquemaItemCatalogo,
    type ItemLido,
    type LeituraTabela,
    MAXIMO_ITENS_IMPORTACAO,
    TarefaIa,
} from "@fechadin/shared";

import { type EntradaIa, ErroIa } from "../../integracoes/ia/ia";
import type { SaidaIa } from "../../integracoes/ia/ia.tarefas";
import * as IaUtil from "../../integracoes/ia/ia.util";
import { ErroApi } from "../../utils/erros";
import { proteger } from "../conversas/entrada-ia.util";
import { converterReais } from "../conversas/rascunho.util";
import * as ImagemUtil from "../midias/imagem.util";
import * as NomeItemUtil from "./nome-item.util";
import * as PlanilhaUtil from "./planilha.util";

const LINHAS_AMOSTRA = 30;
const LIMITE_CELULA_AMOSTRA = 80;
const LIMITE_ROTULO = 40;
const LIMITE_NOME = 200;
const LIMITE_DESCRICAO = 500;
const LIMITE_UNIDADE = 10;
const ROTULO_PADRAO = "Preço";
/** Aba do `frontend/public/modelo-tabela-de-precos.xlsx`. */
const ABA_EXEMPLO = "Exemplo (não é lido)";

const ASSINATURA_ZIP = "504b0304";
/** Contêiner do .xls antigo e do .xlsx com senha. */
const ASSINATURA_CFB = "d0cf11e0";

type RespostaIa = SaidaIa<typeof TarefaIa.IMPORTACAO_CATALOGO>;
type ItemTabela = Omit<ItemLido, "existente" | "repetido">;
type Tabela = Pick<LeituraTabela, "colunas_preco"> & { itens: ItemTabela[] };

const aceitarPreco = (centavos: number): number | null => {
    const { success } = esquemaItemCatalogo.shape.preco_centavos.safeParse(centavos);

    return success && centavos > 0 ? centavos : null;
};

/** Centavos de "R$ 1.234,56", "45,9" ou "45.90 / m²"; `null` quando não é um preço só. */
export const lerPreco = (texto: string): number | null => {
    const [, valor] = /^(?:R\$)?\s*(\d[\d.,]*)\s*(?:\/?\s*[\p{L}²³.]*)$/iu.exec(texto.trim()) ?? [];

    if (!valor) {
        return null;
    }

    const temVirgula = valor.includes(",");
    const pontoDecimal = !temVirgula && /^\d+\.\d{1,2}$/.test(valor);
    const virgulaMilhar = /^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(valor);
    const decimal =
        pontoDecimal || virgulaMilhar ? valor.replaceAll(",", "") : valor.replaceAll(".", "").replace(",", ".");
    const reais = Number(decimal);

    return Number.isFinite(reais) ? aceitarPreco(converterReais(reais)) : null;
};

const limpar = (texto: string) => texto.replace(/\s+/g, " ").trim();

/** A unidade que não cabe no campo nem tem abreviação vai para a descrição. */
const montarItem = (
    nome: string,
    descricao: string,
    unidade: string,
    precos: (number | null)[],
): ItemTabela | undefined => {
    const nomeLimpo = limpar(nome).slice(0, LIMITE_NOME).trim();
    const unidadeLimpa = limpar(unidade).replace(/^por\s+/i, "");
    const abreviada = NomeItemUtil.normalizarUnidade(unidadeLimpa).replace(/^m2$/, "m²").replace(/^m3$/, "m³");
    const curta = [unidadeLimpa, abreviada].find((opcao) => opcao.length <= LIMITE_UNIDADE);
    const detalhe = [limpar(descricao), curta === undefined ? unidadeLimpa : ""].filter(Boolean).join(", ");

    if (!/\p{L}/u.test(nomeLimpo) || precos.every((preco) => preco === null)) {
        return undefined;
    }

    return {
        nome: nomeLimpo,
        descricao: detalhe.slice(0, LIMITE_DESCRICAO).trim(),
        unidade: curta ?? "",
        precos_centavos: precos,
    };
};

/** Numera os rótulos repetidos: "Valor" e "Valor (2)". */
const prepararRotulos = (rotulos: string[]): string[] => {
    const usados = new Map<string, number>();

    return rotulos.map((rotulo) => {
        const texto = limpar(rotulo).slice(0, LIMITE_ROTULO).trim() || ROTULO_PADRAO;
        const chave = NomeItemUtil.normalizarNome(texto);
        const vezes = (usados.get(chave) ?? 0) + 1;

        usados.set(chave, vezes);

        return vezes === 1 ? texto : `${texto} (${vezes})`;
    });
};

const converterFoto = ({ colunas_preco, itens }: RespostaIa): Tabela => {
    const colunas = prepararRotulos(colunas_preco.length > 0 ? colunas_preco : [ROTULO_PADRAO]);

    return {
        colunas_preco: colunas,
        itens: itens.flatMap(({ nome, descricao, unidade, precos_reais }) => {
            const precos = colunas.map((_, i) => aceitarPreco(converterReais(precos_reais[i] ?? 0)));

            return montarItem(nome, descricao, unidade, precos) ?? [];
        }),
    };
};

/** Lê todas as linhas pelas colunas que a IA apontou; colunas de mesmo rótulo em abas diferentes viram uma. */
const converterPlanilha = (abas: PlanilhaUtil.Aba[], apontadas: RespostaIa["abas"]): Tabela => {
    const colunas: string[] = [];
    const itens: ItemTabela[] = [];

    for (const [i, { linhas }] of abas.entries()) {
        const mapa = apontadas.find(({ aba }) => aba === i + 1);

        if (!mapa || mapa.precos.length === 0) {
            continue;
        }

        const rotulos = prepararRotulos(mapa.precos.map(({ rotulo }) => rotulo));
        const posicoes = rotulos.map((rotulo) => {
            const chave = NomeItemUtil.normalizarNome(rotulo);
            const posicao = colunas.findIndex((coluna) => NomeItemUtil.normalizarNome(coluna) === chave);

            return posicao >= 0 ? posicao : colunas.push(rotulo) - 1;
        });

        for (const linha of linhas) {
            const juntar = (numeros: number[], separador: string) => {
                return numeros
                    .map((numero) => linha[numero - 1])
                    .filter(Boolean)
                    .join(separador);
            };
            const precos: (number | null)[] = [];

            for (const [j, { coluna }] of mapa.precos.entries()) {
                precos[posicoes[j]!] = lerPreco(linha[coluna - 1] ?? "");
            }

            const item = montarItem(
                juntar(mapa.nome, " "),
                juntar(mapa.descricao, ", "),
                linha[mapa.unidade - 1] || mapa.unidade_fixa,
                Array.from(precos, (preco) => preco ?? null),
            );

            if (item) {
                itens.push(item);
            }
        }
    }

    const usadas = colunas.map((_, i) => itens.some(({ precos_centavos }) => (precos_centavos[i] ?? null) !== null));

    return {
        colunas_preco: colunas.filter((_, i) => usadas[i]),
        itens: itens.map((item) => ({
            ...item,
            precos_centavos: colunas.map((_, i) => item.precos_centavos[i] ?? null).filter((_, i) => usadas[i]),
        })),
    };
};

/** Primeiras linhas de cada aba, com as colunas numeradas a partir de 1. */
export const descreverPlanilha = (abas: PlanilhaUtil.Aba[]): string => {
    const partes = abas.map(({ nome, linhas }, i) => {
        const amostra = linhas.slice(0, LINHAS_AMOSTRA).map((linha) =>
            linha
                .map((celula, coluna) => celula && `[${coluna + 1}] ${celula.slice(0, LIMITE_CELULA_AMOSTRA)}`)
                .filter(Boolean)
                .join(" | "),
        );

        return `Aba ${i + 1}: ${nome || "sem nome"} (${linhas.length} linhas)\n${amostra.join("\n")}`;
    });

    return `<planilha>\n${proteger(partes.join("\n\n"))}\n</planilha>`;
};

export const PEDIDO_FOTO = "Leia a tabela de preços da foto.";

/** Itens da resposta da IA; sem `abas`, a tabela veio de uma foto. */
export const converter = (abas: PlanilhaUtil.Aba[] | null, resposta: RespostaIa): Tabela => {
    return abas ? converterPlanilha(abas, resposta.abas) : converterFoto(resposta);
};

const consultarIa = async (empresaId: string, entrada: EntradaIa): Promise<RespostaIa> => {
    try {
        return await IaUtil.executar(TarefaIa.IMPORTACAO_CATALOGO, entrada, { empresa_id: empresaId });
    } catch (erro) {
        if (erro instanceof ErroIa && erro.tipo === "formato") {
            throw new ErroApi(422, "Não consegui ler essa tabela inteira. Envie uma parte de cada vez.");
        }

        throw new ErroApi(503, "Não deu para ler a tabela agora. Tente de novo em alguns minutos.");
    }
};

const abrirPlanilha = (arquivo: Buffer): PlanilhaUtil.Aba[] | null => {
    const assinatura = arquivo.subarray(0, 4).toString("hex");

    if (assinatura === ASSINATURA_CFB) {
        throw new ErroApi(422, "Essa planilha é do formato antigo ou tem senha. Salve como .xlsx, sem senha.");
    }

    if (arquivo.subarray(0, 1024).includes("%PDF-")) {
        throw new ErroApi(422, "Ainda não leio PDF aqui. Envie uma foto da tabela ou a planilha.");
    }

    if (assinatura === ASSINATURA_ZIP) {
        return PlanilhaUtil.lerXlsx(arquivo).filter(({ nome }) => nome !== ABA_EXEMPLO);
    }

    // Texto não tem byte zero, a não ser em UTF-16, que começa pela marca de ordem.
    const ehTexto = !arquivo.subarray(0, 8192).includes(0) || assinatura.startsWith("fffe");

    return ehTexto ? PlanilhaUtil.lerCsv(arquivo) : null;
};

const lerPlanilha = async (empresaId: string, abas: PlanilhaUtil.Aba[]): Promise<Tabela> => {
    if (abas.every(({ linhas }) => linhas.length === 0)) {
        return { colunas_preco: [], itens: [] };
    }

    const resposta = await consultarIa(empresaId, { texto: descreverPlanilha(abas) });

    return converter(abas, resposta);
};

const lerFoto = async (empresaId: string, arquivo: Buffer): Promise<Tabela> => {
    const conteudo = await ImagemUtil.prepararLeitura(arquivo).catch(() => {
        throw new ErroApi(422, "Não consegui abrir esse arquivo. Envie uma foto, um .xlsx ou um .csv.");
    });

    return converter(
        null,
        await consultarIa(empresaId, {
            texto: PEDIDO_FOTO,
            imagens: [{ conteudo, mime: "image/jpeg" }],
        }),
    );
};

/** Itens com preço da foto, do XLSX ou do CSV. Lança 422 com o que não dá para ler e 503 sem a IA. */
export const ler = async (empresaId: string, arquivo: Buffer): Promise<Tabela> => {
    const abas = abrirPlanilha(arquivo);
    const tabela = abas ? await lerPlanilha(empresaId, abas) : await lerFoto(empresaId, arquivo);

    if (tabela.itens.length === 0) {
        throw new ErroApi(422, "Não achei nenhum item com preço nesse arquivo.");
    }

    if (tabela.itens.length > MAXIMO_ITENS_IMPORTACAO) {
        const maximo = MAXIMO_ITENS_IMPORTACAO.toLocaleString("pt-BR");

        throw new ErroApi(422, `Essa tabela tem mais de ${maximo} itens. Divida em partes e envie uma por vez.`);
    }

    return tabela;
};
