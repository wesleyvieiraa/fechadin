import {
    calcularEtapas,
    type CondicoesCobranca,
    type EtapaCondicao,
    MetodoPagamento,
    NOMES_METODO_PAGAMENTO,
    TipoValorEtapa,
} from "@fechadin/shared";

export const METODOS = Object.values(MetodoPagamento).map((metodo) => ({
    valor: metodo,
    rotulo: NOMES_METODO_PAGAMENTO[metodo],
}));

const criarEtapa = (descricao: string, percentual: number | null): EtapaCondicao => ({
    descricao,
    tipo: percentual === null ? TipoValorEtapa.RESTANTE : TipoValorEtapa.PERCENTUAL,
    valor: percentual,
});

const UNICA = [criarEtapa("Pagamento", null)];

export const MODELOS_ETAPAS: { rotulo: string; valor: EtapaCondicao[] }[] = [
    { rotulo: "Tudo de uma vez", valor: UNICA },
    { rotulo: "Metade antes, metade na entrega", valor: [criarEtapa("Sinal", 50), criarEtapa("Na entrega", null)] },
    {
        rotulo: "Em três partes",
        valor: [criarEtapa("Sinal", 30), criarEtapa("Durante o serviço", 40), criarEtapa("Na entrega", null)],
    },
];

export const saoIguais = (etapas: EtapaCondicao[], modelo: EtapaCondicao[]): boolean => {
    return (
        etapas.length === modelo.length &&
        etapas.every(({ tipo, valor }, i) => tipo === modelo[i]!.tipo && valor === modelo[i]!.valor)
    );
};

/** Inclui uma etapa vazia antes da última, que cobra sempre o restante. */
export const incluirEtapa = (etapas: EtapaCondicao[]): EtapaCondicao[] => {
    const ultima = etapas.at(-1) ?? UNICA[0]!;
    const nova = { descricao: etapas.length === 1 ? "Sinal" : "", tipo: TipoValorEtapa.PERCENTUAL, valor: null };

    return [
        ...etapas.slice(0, -1),
        nova,
        etapas.length === 1 && ultima.descricao === UNICA[0]!.descricao
            ? { ...ultima, descricao: "Na entrega" }
            : ultima,
    ];
};

/** Tira a etapa; quando sobra só o restante, volta ao pagamento único. */
export const removerEtapa = (etapas: EtapaCondicao[], posicao: number): EtapaCondicao[] => {
    const restantes = etapas.filter((_, i) => i !== posicao);

    return restantes.length === 1 ? UNICA : restantes;
};

/** Inclui ou tira a forma de pagamento, na ordem de `METODOS`. */
export const alternarMetodo = (metodos: MetodoPagamento[], metodo: MetodoPagamento): MetodoPagamento[] => {
    return Object.values(MetodoPagamento).filter((opcao) => {
        return opcao === metodo ? !metodos.includes(opcao) : metodos.includes(opcao);
    });
};

/** Valor de cada etapa durante o preenchimento; `null` enquanto falta um dado da conta ou ela não fecha. */
export const calcularParciais = (total: number, { etapas }: Pick<CondicoesCobranca, "etapas">): (number | null)[] => {
    const valores = calcularEtapas(total, etapas);
    const completas = etapas.slice(0, -1).every(({ valor }) => typeof valor === "number");

    return valores.map((valor, i) => {
        const definida = i === etapas.length - 1 ? completas : typeof etapas[i]!.valor === "number";

        return total > 0 && definida && valor > 0 ? valor : null;
    });
};
