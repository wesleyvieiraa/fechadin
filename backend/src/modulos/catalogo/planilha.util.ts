import { unzipSync } from "fflate";

import { ErroApi } from "../../utils/erros";

const MAXIMO_ABAS = 10;
const MAXIMO_LINHAS = 5_000;
const MAXIMO_COLUNAS = 50;
const MAXIMO_MESCLAS = 2_000;
const LIMITE_ARQUIVO_INTERNO_BYTES = 10 * 1024 * 1024;

const PASTA = "xl/";
const ARQUIVO_ABAS = "xl/workbook.xml";
const ARQUIVO_RELACOES = "xl/_rels/workbook.xml.rels";
const ARQUIVO_TEXTOS = "xl/sharedStrings.xml";

const MENSAGEM_ILEGIVEL = "Não consegui abrir essa planilha. Salve como .xlsx ou .csv e envie de novo.";
const MENSAGEM_GRANDE = `Essa planilha é grande demais. Envie até ${MAXIMO_LINHAS.toLocaleString("pt-BR")} linhas por vez.`;

/** Linhas com algum conteúdo; as colunas vazias viram texto vazio. */
export type Aba = { nome: string; linhas: string[][] };

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const decodificar = (texto: string): string => {
    return texto.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (original, hexadecimal, decimal, nome) => {
        if (nome) {
            return ENTIDADES[nome] ?? original;
        }

        const codigo = hexadecimal ? Number.parseInt(hexadecimal, 16) : Number(decimal);

        return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : "";
    });
};

const limpar = (texto: string) => texto.replace(/\s+/g, " ").trim();

const lerAtributo = (marca: string, nome: string): string | undefined => {
    const [, valor] = new RegExp(`(?:^|\\s)(?:\\w+:)?${nome}=["']([^"']*)["']`).exec(marca) ?? [];

    return valor === undefined ? undefined : decodificar(valor);
};

/** Pedaços depois de cada `<nome`, até a próxima; o custo é linear mesmo com XML malformado. */
const separar = (xml: string, nome: string): string[] => {
    return xml
        .split(`<${nome}`)
        .slice(1)
        .filter((pedaco) => /^[\s/>]/.test(pedaco));
};

const lerConteudo = (pedaco: string, nome: string): string => {
    const inicio = pedaco.indexOf(">") + 1;
    const fim = pedaco.indexOf(`</${nome}>`, inicio);

    return pedaco[inicio - 2] === "/" || fim < 0 ? "" : pedaco.slice(inicio, fim);
};

/** Junta os trechos de um texto formatado. */
const lerTextos = (xml: string): string => {
    return decodificar(
        separar(xml, "t")
            .map((pedaco) => lerConteudo(pedaco, "t"))
            .join(""),
    );
};

/** "B" é 1. */
const lerColuna = (letras: string): number => {
    return [...letras].reduce((total, letra) => total * 26 + letra.charCodeAt(0) - 64, 0) - 1;
};

/** Número gravado pela planilha, com a vírgula que o texto em português usa. */
const formatarNumero = (valor: string): string => {
    const numero = Number(valor);

    return valor.trim() === "" || !Number.isFinite(numero)
        ? valor
        : String(Number(numero.toFixed(6))).replace(".", ",");
};

const lerCelula = (pedaco: string, textos: string[]): string => {
    const tipo = lerAtributo(pedaco.slice(0, pedaco.indexOf(">")), "t") ?? "n";
    const conteudo = lerConteudo(pedaco, "c");
    const valor = separar(conteudo, "v").map((parte) => lerConteudo(parte, "v"))[0] ?? "";

    switch (tipo) {
        case "s":
            return textos[Number(valor)] ?? "";
        case "inlineStr":
            return lerTextos(conteudo);
        case "str":
            return decodificar(valor);
        case "n":
            return formatarNumero(valor);
        default:
            return "";
    }
};

/** Repete nas linhas de baixo o valor da célula mesclada na vertical. */
const preencherMescladas = (xml: string, linhas: Map<number, string[]>) => {
    for (const pedaco of separar(xml, "mergeCell").slice(0, MAXIMO_MESCLAS)) {
        const [, letras, inicio, outrasLetras, fim] =
            /ref=["']([A-Z]{1,3})(\d+):([A-Z]{1,3})(\d+)["']/.exec(pedaco.slice(0, 100)) ?? [];

        if (!letras || letras !== outrasLetras) {
            continue;
        }

        const coluna = lerColuna(letras);
        const valor = linhas.get(Number(inicio))?.[coluna];

        for (let i = Number(inicio) + 1; valor && i <= Math.min(Number(fim), Number(inicio) + MAXIMO_LINHAS); i++) {
            const linha = linhas.get(i);

            if (linha) {
                linha[coluna] = valor;
            }
        }
    }
};

const lerAba = (xml: string, textos: string[]): string[][] => {
    const linhas = new Map<number, string[]>();
    let numero = 0;

    for (const pedaco of separar(xml, "row")) {
        const celulas: string[] = [];
        let coluna = -1;

        numero = Number(lerAtributo(pedaco.slice(0, pedaco.indexOf(">")), "r") ?? numero + 1);

        for (const celula of separar(pedaco, "c")) {
            const [letras] = /^[A-Z]{1,3}/.exec(lerAtributo(celula.slice(0, celula.indexOf(">")), "r") ?? "") ?? [];

            coluna = letras ? lerColuna(letras) : coluna + 1;

            if (coluna < MAXIMO_COLUNAS) {
                celulas[coluna] = limpar(lerCelula(celula, textos));
            }
        }

        if (celulas.some(Boolean)) {
            linhas.set(
                numero,
                Array.from(celulas, (celula) => celula ?? ""),
            );
        }

        if (linhas.size > MAXIMO_LINHAS) {
            throw new ErroApi(422, MENSAGEM_GRANDE);
        }
    }

    preencherMescladas(xml, linhas);

    return [...linhas.values()];
};

/** Lê os arquivos pedidos de dentro do XLSX, sem o prefixo de namespace que alguns programas põem nas marcas. */
const abrir = (conteudo: Buffer, nomes: string[]): Record<string, string> => {
    const arquivos = unzipSync(new Uint8Array(conteudo), {
        filter: ({ name, originalSize }) => {
            if (!nomes.includes(name)) {
                return false;
            }

            if (originalSize > LIMITE_ARQUIVO_INTERNO_BYTES) {
                throw new ErroApi(422, MENSAGEM_GRANDE);
            }

            return true;
        },
    });

    return Object.fromEntries(
        Object.entries(arquivos).map(([nome, bytes]) => [
            nome,
            Buffer.from(bytes)
                .toString("utf8")
                .replace(/<(\/?)[a-z]\w*:/gi, "<$1"),
        ]),
    );
};

const lerAbasXlsx = (conteudo: Buffer): Aba[] => {
    const base = abrir(conteudo, [ARQUIVO_ABAS, ARQUIVO_RELACOES, ARQUIVO_TEXTOS]);
    const caminhos = new Map(
        separar(base[ARQUIVO_RELACOES] ?? "", "Relationship").map((pedaco) => {
            const destino = lerAtributo(pedaco, "Target") ?? "";

            return [lerAtributo(pedaco, "Id"), destino.startsWith("/") ? destino.slice(1) : `${PASTA}${destino}`];
        }),
    );
    const visiveis = separar(base[ARQUIVO_ABAS] ?? "", "sheet")
        .filter((pedaco) => ["visible", undefined].includes(lerAtributo(pedaco, "state")))
        .map((pedaco) => ({
            nome: lerAtributo(pedaco, "name") ?? "",
            caminho: caminhos.get(lerAtributo(pedaco, "id")) ?? "",
        }));

    if (visiveis.length === 0) {
        throw new ErroApi(422, MENSAGEM_ILEGIVEL);
    }

    if (visiveis.length > MAXIMO_ABAS) {
        throw new ErroApi(422, `Essa planilha tem abas demais. Envie até ${MAXIMO_ABAS} por vez.`);
    }

    const textos = separar(base[ARQUIVO_TEXTOS] ?? "", "si").map((pedaco) => lerTextos(lerConteudo(pedaco, "si")));
    const folhas = abrir(
        conteudo,
        visiveis.map(({ caminho }) => caminho),
    );

    return visiveis.map(({ nome, caminho }) => ({ nome, linhas: lerAba(folhas[caminho] ?? "", textos) }));
};

/** Lança 422 com um XLSX que não dá para abrir. */
export const lerXlsx = (conteudo: Buffer): Aba[] => {
    try {
        return lerAbasXlsx(conteudo);
    } catch (erro) {
        throw erro instanceof ErroApi ? erro : new ErroApi(422, MENSAGEM_ILEGIVEL);
    }
};

const decodificarTexto = (conteudo: Buffer): string => {
    if (conteudo[0] === 0xff && conteudo[1] === 0xfe) {
        return new TextDecoder("utf-16le").decode(conteudo);
    }

    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(conteudo);
    } catch {
        return new TextDecoder("windows-1252").decode(conteudo);
    }
};

/** Ignora o que está entre aspas. A vírgula fica por último porque também separa os centavos. */
const descobrirSeparador = (texto: string): string => {
    const amostra = texto
        .replace(/"[^"]*"/g, "")
        .split("\n")
        .slice(0, 20)
        .filter(Boolean);

    return (
        ["\t", ";"].find((separador) => {
            return amostra.filter((linha) => linha.includes(separador)).length >= amostra.length / 2;
        }) ?? ","
    );
};

/** Aceita aspas com separador e quebra de linha dentro. */
export const lerCsv = (conteudo: Buffer): Aba[] => {
    const texto = decodificarTexto(conteudo).replace(/\r\n?/g, "\n");
    const separador = descobrirSeparador(texto);
    const linhas: string[][] = [];
    let linha: string[] = [];
    let celula = "";
    let entreAspas = false;

    const fecharLinha = () => {
        const celulas = [...linha, celula].slice(0, MAXIMO_COLUNAS).map(limpar);

        if (celulas.some(Boolean)) {
            linhas.push(celulas);
        }

        linha = [];
        celula = "";
    };

    for (let i = 0; i < texto.length; i++) {
        const letra = texto[i]!;

        if (letra === '"' && entreAspas && texto[i + 1] === '"') {
            celula += '"';
            i++;
        } else if (letra === '"' && (entreAspas || celula.trim() === "")) {
            entreAspas = !entreAspas;
        } else if (letra === separador && !entreAspas) {
            linha.push(celula);
            celula = "";
        } else if (letra === "\n" && !entreAspas) {
            fecharLinha();
        } else {
            celula += letra;
        }

        if (linhas.length > MAXIMO_LINHAS) {
            throw new ErroApi(422, MENSAGEM_GRANDE);
        }
    }

    fecharLinha();

    return [{ nome: "", linhas }];
};
