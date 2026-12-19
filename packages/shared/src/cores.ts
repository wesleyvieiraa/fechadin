/** Cores prontas para a marca da empresa; qualquer outra entra pelo seletor de cor. */
export const CORES_MARCA = [
    { nome: "Marrom madeira", valor: "#7a4a22" },
    { nome: "Azul", valor: "#1f4e8c" },
    { nome: "Verde", valor: "#2f6b3a" },
    { nome: "Vermelho", valor: "#a3302a" },
    { nome: "Grafite", valor: "#33363f" },
] as const;

/** Tons claros para o apoio: fundo dos itens, do total ou linhas, conforme o modelo. */
export const CORES_SECUNDARIAS = [
    { nome: "Areia", valor: "#e9d8c4" },
    { nome: "Azul claro", valor: "#dbe6f3" },
    { nome: "Verde claro", valor: "#dcebdc" },
    { nome: "Rosado", valor: "#f3dedb" },
    { nome: "Amarelo claro", valor: "#f6eac2" },
] as const;

/** Usada enquanto a empresa não escolhe a dela. */
export const COR_PADRAO_MARCA = "#33363f";

const COR_TEXTO_CLARO = "#ffffff";
const COR_TEXTO_ESCURO = "#1a1b1f";

/** Luminância relativa da WCAG, de 0 (preto) a 1 (branco); recebe `#rrggbb`. */
const calcularLuminancia = (cor: string): number => {
    const [vermelho, verde, azul] = [1, 3, 5].map((posicao) => {
        const canal = parseInt(cor.slice(posicao, posicao + 2), 16) / 255;

        return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * vermelho! + 0.7152 * verde! + 0.0722 * azul!;
};

/** Cor de texto com mais contraste sobre o fundo `#rrggbb`. */
export const escolherCorTexto = (corFundo: string): string => {
    const luminancia = calcularLuminancia(corFundo);
    const contrasteClaro = 1.05 / (luminancia + 0.05);
    const contrasteEscuro = (luminancia + 0.05) / (calcularLuminancia(COR_TEXTO_ESCURO) + 0.05);

    return contrasteClaro >= contrasteEscuro ? COR_TEXTO_CLARO : COR_TEXTO_ESCURO;
};
