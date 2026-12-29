import {
    calcularEtapas,
    calcularDiasValidade,
    calcularValorItem,
    type CondicoesCobranca,
    type ConteudoOrcamento,
    type CostumePagamento,
    type DadosOrcamento,
    descreverCobranca,
    esquemaOrcamento,
    extrairDigitos,
    type ItemRascunho,
    type RascunhoOrcamento,
    ResponsavelTaxa,
    VALOR_MINIMO_COBRANCA_CENTAVOS,
} from "@fechadin/shared";

import type { OperacaoIa, SaidaIa } from "../../integracoes/ia/ia.tarefas";
import { ErroApi } from "../../utils/erros";
import * as NomeItemUtil from "../catalogo/nome-item.util";
import type { ImagensItens } from "../orcamentos/orcamento-arquivo.util";
import * as CobrancaConversaUtil from "./cobranca-conversa.util";

const {
    cliente: esquemaCliente,
    itens: esquemaItens,
    pagamento,
    parcelas,
    acrescimo_percentual,
    validade_dias,
    observacoes,
} = esquemaOrcamento.shape;
const { descricao, quantidade, unidade, valor_unitario_centavos } = esquemaItens.element.shape;

const ITENS_MAXIMOS = 200;

type OrcamentoIa = Omit<SaidaIa<"extracao_orcamento">["orcamentos"][number], "titulo">;
type ClienteIa = OrcamentoIa["cliente"];
type ItemIa = OrcamentoIa["itens"][number];
type DescontoIa = Pick<ItemIa, "desconto_reais" | "desconto_percentual" | "valor_com_desconto_reais">;
type CondicoesIa = Pick<
    OrcamentoIa,
    "pagamento" | "validade_dias" | "observacoes" | "desconto_reais" | "desconto_percentual"
>;

type SemAlvo<Operacao> = Operacao extends { orcamento: number } ? Omit<Operacao, "orcamento"> : never;

/** Operação sobre o conteúdo de um orçamento, já separada pelo orçamento em que mexe. */
export type OperacaoConteudo = SemAlvo<Exclude<OperacaoIa, { tipo: "copiar_orcamento" | "remover_orcamento" }>>;

/** Valores que a empresa usa quando a mensagem não diz outra coisa. */
export type PadroesEmpresa = {
    validade_padrao_dias?: number | null;
    observacoes_padrao?: string | null;
    /** Condição mais frequente nos últimos orçamentos. */
    costume?: CostumePagamento | null;
    /** Sem isso, as condições ficam só no texto. */
    recebe_pelo_link?: boolean;
};

/** Rascunho com o que a pessoa precisa saber sobre o que não entrou nele. */
export type RascunhoConvertido = { rascunho: RascunhoOrcamento; avisos: string[] };

const SEM_PARCELAS = { parcelas: null, acrescimo_percentual: null };

/** O que uma forma de pagamento nova apaga da anterior. */
const SEM_CONDICOES = { ...SEM_PARCELAS, cobranca: null, pagamento_do_costume: false };

const VAZIO: RascunhoOrcamento = {
    cliente: { nome: "", telefone: "", email: "", documento: "" },
    itens: [],
    desconto_centavos: 0,
    desconto_percentual: null,
    pagamento: null,
    ...SEM_CONDICOES,
    validade_dias: null,
    observacoes: "",
};

/** Arredonda pelo texto decimal, porque 1.005 * 100 em ponto flutuante dá 100.49999. */
export const converterReais = (reais: number): number => Math.round(Number(`${reais}e2`));

/** Antes do desconto; só conta o item com preço. */
const calcularValor = ({
    quantidade,
    valor_unitario_centavos,
}: Pick<ItemRascunho, "quantidade" | "valor_unitario_centavos">): number => {
    return calcularValorItem({ quantidade, valor_unitario_centavos: valor_unitario_centavos ?? 0 });
};

/** Em centavos, sem passar do valor. */
const calcularDesconto = (
    valorCentavos: number,
    { desconto_centavos, desconto_percentual }: Pick<ItemRascunho, "desconto_centavos" | "desconto_percentual">,
): number => {
    const desconto =
        typeof desconto_percentual === "number"
            ? Math.round((valorCentavos * desconto_percentual) / 100)
            : (desconto_centavos ?? 0);

    return Math.min(desconto, valorCentavos);
};

const aceitar = <Valor>(
    esquema: { safeParse: (valor: unknown) => { success: boolean; data?: Valor } },
    valor: unknown,
): Valor | null => {
    const resultado = esquema.safeParse(valor);

    return resultado.success ? (resultado.data ?? null) : null;
};

/** Campos do desconto que mudam; vazio quando a IA não falou dele. */
const lerDesconto = ({ desconto_reais, desconto_percentual }: Omit<DescontoIa, "valor_com_desconto_reais">) => {
    if (desconto_reais === null && desconto_percentual === null) {
        return {};
    }

    const percentualValido = desconto_percentual !== null && desconto_percentual > 0 && desconto_percentual <= 100;

    return {
        desconto_percentual: percentualValido ? desconto_percentual : null,
        desconto_centavos: Math.max(0, converterReais(desconto_reais ?? 0) || 0),
    };
};

/** O mesmo que `lerDesconto`, para um item. O preço final por unidade vira desconto em centavos. */
const converterDesconto = (
    { desconto_reais, desconto_percentual, valor_com_desconto_reais }: DescontoIa,
    item: Pick<ItemRascunho, "quantidade" | "valor_unitario_centavos">,
) => {
    if (valor_com_desconto_reais !== null && item.valor_unitario_centavos !== null) {
        const precoFinal = aceitar(valor_unitario_centavos, converterReais(valor_com_desconto_reais));
        const valorFinal = calcularValorItem({
            quantidade: item.quantidade,
            valor_unitario_centavos: precoFinal ?? item.valor_unitario_centavos,
        });

        return { desconto_percentual: null, desconto_centavos: Math.max(0, calcularValor(item) - valorFinal) };
    }

    return lerDesconto({ desconto_reais, desconto_percentual });
};

/** O item mudou e o preço, achado pelo sistema para o anterior, deixou de valer. */
const perdeuPreco = (
    { descricao, unidade, valor_unitario_centavos, origem_preco }: ItemRascunho,
    novo: Pick<ItemRascunho, "descricao" | "unidade">,
): boolean => {
    const ehOMesmo =
        NomeItemUtil.normalizarNome(descricao) === NomeItemUtil.normalizarNome(novo.descricao) &&
        NomeItemUtil.ehMesmaUnidade(unidade, novo.unidade);

    return Boolean(origem_preco) && origem_preco!.preco_centavos === valor_unitario_centavos && !ehOMesmo;
};

/** Aplica só os campos preenchidos; um preço inválido vira preço que falta. */
const aplicarItem = (
    item: ItemRascunho,
    dados: Omit<ItemIa, "descricao"> & { descricao: string | null },
): ItemRascunho => {
    const identidade = {
        descricao: aceitar(descricao, dados.descricao?.trim().slice(0, 500)) ?? item.descricao,
        unidade: dados.unidade === null ? item.unidade : (aceitar(unidade, dados.unidade) ?? item.unidade),
    };
    const semPreco = dados.valor_unitario_reais === null && perdeuPreco(item, identidade);
    const preco =
        dados.valor_unitario_reais === null
            ? semPreco
                ? null
                : item.valor_unitario_centavos
            : aceitar(valor_unitario_centavos, converterReais(dados.valor_unitario_reais));
    const medida = dados.quantidade === null ? null : aceitar(quantidade, Number(dados.quantidade.toFixed(3)));

    const conta = { quantidade: medida ?? item.quantidade, valor_unitario_centavos: preco };

    return {
        ...item,
        ...conta,
        ...converterDesconto(dados, conta),
        ...identidade,
        ...(semPreco && { origem_preco: null }),
    };
};

const criarItem = (dados: ItemIa): ItemRascunho => {
    const base = { descricao: "Item", quantidade: 1, unidade: "", valor_unitario_centavos: null, imagem_chave: null };

    return aplicarItem(base, dados);
};

const aplicarCliente = (cliente: RascunhoOrcamento["cliente"], dados: ClienteIa, avisos: string[]) => {
    const telefone = dados.telefone && extrairDigitos(dados.telefone).replace(/^55(?=\d{10,11}$)/, "");
    const novos = {
        nome: aceitar(esquemaCliente.shape.nome, dados.nome?.trim().slice(0, 120)),
        telefone: telefone && aceitar(esquemaCliente.shape.telefone, telefone),
        email: dados.email && aceitar(esquemaCliente.shape.email, dados.email.trim()),
        documento: dados.documento && aceitar(esquemaCliente.shape.documento, dados.documento),
    };
    const recusados = [
        dados.telefone && !novos.telefone && "telefone",
        dados.email && !novos.email && "e-mail",
        dados.documento && !novos.documento && "CPF ou CNPJ",
    ].filter(Boolean);

    if (recusados.length > 0) {
        avisos.push(`Deixei de fora do cliente: ${recusados.join(", ")}. Confira e mande de novo.`);
    }

    return {
        nome: novos.nome || cliente.nome,
        telefone: novos.telefone || cliente.telefone,
        email: novos.email || cliente.email,
        documento: novos.documento || cliente.documento,
    };
};

/** Os dois campos juntos; vazios quando falta um deles ou algum é inválido. */
const converterParcelas = (dados: { parcelas: number | null; acrescimo_percentual: number | null }) => {
    const convertidas = {
        parcelas: aceitar(parcelas, dados.parcelas),
        acrescimo_percentual: aceitar(acrescimo_percentual, dados.acrescimo_percentual),
    };

    return convertidas.parcelas === null || convertidas.acrescimo_percentual === null ? SEM_PARCELAS : convertidas;
};

/** Com as condições do link, o texto é delas e as parcelas avulsas não valem. */
const aplicarCobranca = (cobranca: CondicoesCobranca) => ({
    ...SEM_CONDICOES,
    pagamento: descreverCobranca(cobranca),
    cobranca,
});

/** Pagamento da extração; o costume da empresa só vale quando a mensagem não disse nada sobre ele. */
const lerPagamento = (
    dados: OrcamentoIa,
    { costume = null, recebe_pelo_link = false }: PadroesEmpresa,
    avisos: string[],
): Partial<RascunhoOrcamento> => {
    const texto = aceitar(pagamento, dados.pagamento?.trim().slice(0, 200)) || null;
    const semCondicao = !texto && dados.parcelas === null && !CobrancaConversaUtil.temCondicao(dados.cobranca);

    if (semCondicao) {
        if (!costume) {
            return SEM_CONDICOES;
        }

        const { cobranca, ...condicao } = costume;

        return { ...(cobranca ? aplicarCobranca(cobranca) : condicao), pagamento_do_costume: true };
    }

    const cobranca = recebe_pelo_link ? CobrancaConversaUtil.converter(dados.cobranca, avisos) : null;

    if (cobranca) {
        return aplicarCobranca(cobranca);
    }

    // Sem a taxa na mensagem, a de costume só serve se não for 0: o texto pode dizer "com taxa".
    return {
        ...SEM_CONDICOES,
        pagamento: texto,
        ...converterParcelas({
            parcelas: dados.parcelas,
            acrescimo_percentual: dados.acrescimo_percentual ?? (costume?.acrescimo_percentual || null),
        }),
    };
};

const aplicarCondicoes = (rascunho: RascunhoOrcamento, dados: CondicoesIa): RascunhoOrcamento => {
    return {
        ...rascunho,
        ...lerDesconto(dados),
        pagamento: aceitar(pagamento, dados.pagamento?.trim().slice(0, 200)) ?? rascunho.pagamento,
        validade_dias: aceitar(validade_dias, dados.validade_dias) ?? rascunho.validade_dias,
        observacoes:
            dados.observacoes === null
                ? rascunho.observacoes
                : (aceitar(observacoes, dados.observacoes.trim().slice(0, 1000)) ?? rascunho.observacoes),
    };
};

/** Valor cheio, desconto e total de um item; tudo zero enquanto ele não tem preço. */
export const calcularItem = (item: ItemRascunho) => {
    const valor = calcularValor(item);
    const desconto = calcularDesconto(valor, item);

    return { valor_centavos: valor, desconto_centavos: desconto, total_centavos: valor - desconto };
};

/** O subtotal soma os itens já com o desconto de cada um; o desconto do orçamento nunca passa dele. */
export const calcularTotais = (rascunho: RascunhoOrcamento) => {
    const subtotal = rascunho.itens.reduce((soma, item) => soma + calcularItem(item).total_centavos, 0);
    const desconto = calcularDesconto(subtotal, rascunho);

    return {
        subtotal_centavos: subtotal,
        desconto_centavos: desconto,
        total_centavos: subtotal - desconto,
    };
};

export const listarFaltas = (rascunho: RascunhoOrcamento) => ({
    itens: rascunho.itens.length === 0,
    precos: rascunho.itens.some((item) => item.valor_unitario_centavos === null),
    cliente: !rascunho.cliente.nome,
    pagamento: !rascunho.pagamento,
    validade: rascunho.validade_dias === null,
});

export const estaCompleto = (rascunho: RascunhoOrcamento): boolean => {
    return !Object.values(listarFaltas(rascunho)).includes(true);
};

const limitarItens = (rascunho: RascunhoOrcamento, avisos: string[]): RascunhoOrcamento => {
    if (rascunho.itens.length > ITENS_MAXIMOS) {
        avisos.push(`O orçamento aceita até ${ITENS_MAXIMOS} itens. Deixei os últimos de fora.`);
    }

    return { ...rascunho, itens: rascunho.itens.slice(0, ITENS_MAXIMOS) };
};

/** Rascunho novo a partir da extração, com os padrões e o costume da empresa no que a mensagem não disse. */
export const criar = (dados: OrcamentoIa, padroes: PadroesEmpresa = {}): RascunhoConvertido => {
    const avisos: string[] = [];
    const base: RascunhoOrcamento = {
        ...VAZIO,
        validade_dias: padroes.validade_padrao_dias ?? null,
        observacoes: padroes.observacoes_padrao ?? "",
    };
    const rascunho = {
        ...aplicarCondicoes(base, dados),
        ...lerPagamento(dados, padroes, avisos),
        cliente: aplicarCliente(base.cliente, dados.cliente, avisos),
        itens: dados.itens.map(criarItem),
    };

    return { rascunho: limitarItens(rascunho, avisos), avisos };
};

/** Parcelas novas num orçamento com link: a taxa vai para quem a pessoa disse, e o texto acompanha. */
const alterarParcelas = (
    rascunho: RascunhoOrcamento,
    dados: { parcelas: number; acrescimo_percentual: number },
    avisos: string[],
): RascunhoOrcamento => {
    const { cobranca } = rascunho;

    if (!cobranca) {
        return { ...rascunho, ...converterParcelas(dados), pagamento_do_costume: false };
    }

    return {
        ...rascunho,
        ...aplicarCobranca({
            ...cobranca,
            parcelas: CobrancaConversaUtil.limitarParcelas(dados.parcelas, avisos),
            taxa_por: dados.acrescimo_percentual > 0 ? ResponsavelTaxa.CLIENTE : ResponsavelTaxa.EMPRESA,
        }),
    };
};

/** Operações que mexem no pagamento, na ordem em que uma se apoia na outra; as demais vêm antes. */
const ORDEM_PAGAMENTO: OperacaoConteudo["tipo"][] = ["alterar_parcelas", "alterar_cobranca"];

/** Aplica as operações sobre o rascunho; os números de item são sempre os do rascunho recebido. */
export const editar = (
    original: RascunhoOrcamento,
    operacoes: OperacaoConteudo[],
    recebePeloLink = false,
): RascunhoConvertido => {
    const avisos: string[] = [];
    const itens: (ItemRascunho | null)[] = [...original.itens];
    const novos: ItemRascunho[] = [];
    let rascunho = original;
    // Uma forma de pagamento nova apaga as condições, então as operações que as definem vêm por último.
    const ordenadas = operacoes.toSorted((primeira, segunda) => {
        return ORDEM_PAGAMENTO.indexOf(primeira.tipo) - ORDEM_PAGAMENTO.indexOf(segunda.tipo);
    });

    for (const operacao of ordenadas) {
        if (operacao.tipo === "adicionar_item") {
            if (operacao.descricao?.trim()) {
                novos.push(criarItem({ ...operacao, descricao: operacao.descricao }));
            } else {
                avisos.push("Não entendi qual item incluir. Me mande a descrição dele.");
            }
        } else if (operacao.tipo === "alterar_cliente") {
            rascunho = { ...rascunho, cliente: aplicarCliente(rascunho.cliente, operacao, avisos) };
        } else if (operacao.tipo === "alterar_condicoes") {
            rascunho = {
                ...aplicarCondicoes(rascunho, operacao),
                ...(operacao.pagamento ? SEM_CONDICOES : {}),
            };
        } else if (operacao.tipo === "alterar_parcelas") {
            rascunho = alterarParcelas(rascunho, operacao, avisos);
        } else if (operacao.tipo === "alterar_cobranca") {
            const cobranca = recebePeloLink ? CobrancaConversaUtil.converter(operacao, avisos) : null;

            rascunho = cobranca ? { ...rascunho, ...aplicarCobranca(cobranca) } : { ...rascunho, cobranca: null };
        } else {
            const posicao = operacao.item - 1;
            const item = itens[posicao];

            if (!original.itens[posicao]) {
                avisos.push(`Não achei o item ${operacao.item}.`);
            } else if (item) {
                itens[posicao] = operacao.tipo === "remover_item" ? null : aplicarItem(item, operacao);
            }
        }
    }

    const itensFinais = [...itens.filter((item) => item !== null), ...novos];

    return { rascunho: limitarItens({ ...rascunho, itens: itensFinais }, avisos), avisos };
};

/** Rascunho igual a uma versão já gerada. */
export const criarDoConteudo = (conteudo: ConteudoOrcamento, imagens: ImagensItens): RascunhoOrcamento => ({
    cliente: {
        nome: conteudo.cliente.nome,
        telefone: conteudo.cliente.telefone ?? "",
        email: conteudo.cliente.email ?? "",
        documento: conteudo.cliente.documento ?? "",
    },
    itens: conteudo.itens.map((item, i) => ({
        descricao: item.descricao,
        quantidade: item.quantidade,
        unidade: item.unidade,
        valor_unitario_centavos: item.valor_unitario_centavos,
        desconto_centavos: item.desconto_centavos ?? 0,
        imagem_chave: imagens[i] ?? null,
    })),
    desconto_centavos: conteudo.desconto_centavos,
    desconto_percentual: null,
    pagamento: conteudo.pagamento,
    ...SEM_CONDICOES,
    ...(conteudo.cobranca
        ? { cobranca: conteudo.cobranca }
        : {
              parcelas: conteudo.parcelamento?.parcelas ?? null,
              acrescimo_percentual: conteudo.parcelamento?.acrescimo_percentual ?? null,
          }),
    validade_dias: calcularDiasValidade(conteudo.emitido_em, conteudo.valido_ate),
    observacoes: conteudo.observacoes ?? "",
});

/** O link consegue cobrar todas as etapas com o total de agora. */
export const cobraPeloLink = (rascunho: RascunhoOrcamento): boolean => {
    const { cobranca } = rascunho;

    return (
        Boolean(cobranca) &&
        calcularEtapas(calcularTotais(rascunho).total_centavos, cobranca!.etapas).every((valor) => {
            return valor >= VALOR_MINIMO_COBRANCA_CENTAVOS;
        })
    );
};

/** As condições numa linha só, no tamanho que o campo aceita. */
export const juntarLinhas = (texto: string): string => texto.replace(/\s*\n\s*/g, "; ").slice(0, 200);

/** Dados do orçamento, pelo mesmo schema da plataforma. Lança 422 quando falta algo ou um campo é inválido. */
export const converterParaOrcamento = (rascunho: RascunhoOrcamento): DadosOrcamento => {
    const comLink = cobraPeloLink(rascunho);
    const resultado = esquemaOrcamento.safeParse({
        ...rascunho,
        pagamento: comLink ? "" : juntarLinhas(rascunho.pagamento ?? ""),
        cobranca: comLink ? rascunho.cobranca : null,
        itens: rascunho.itens.map((item) => ({ ...item, desconto_centavos: calcularItem(item).desconto_centavos })),
        desconto_centavos: calcularTotais(rascunho).desconto_centavos,
    });

    if (!resultado.success) {
        throw new ErroApi(422, resultado.error.issues[0]!.message);
    }

    return resultado.data;
};

const descreverDesconto = ({ desconto_centavos, desconto_percentual }: Partial<ItemRascunho>) => {
    return typeof desconto_percentual === "number"
        ? { desconto_percentual }
        : { desconto_reais: (desconto_centavos ?? 0) / 100 };
};

/** Texto do rascunho para a IA, com os itens numerados a partir de 1 e os valores em reais. */
export const descreverParaIa = (rascunho: RascunhoOrcamento): string => {
    const { itens, cliente, desconto_centavos, desconto_percentual, cobranca, ...restantes } = rascunho;
    const condicoes: Partial<typeof restantes> = { ...restantes };

    delete condicoes.pagamento_do_costume;

    return JSON.stringify(
        {
            cliente,
            itens: itens.map((item, i) => ({
                item: i + 1,
                descricao: item.descricao,
                quantidade: item.quantidade,
                unidade: item.unidade,
                valor_unitario_reais:
                    item.valor_unitario_centavos === null ? "falta informar" : item.valor_unitario_centavos / 100,
                ...descreverDesconto(item),
            })),
            ...descreverDesconto({ desconto_centavos, desconto_percentual }),
            ...condicoes,
            ...(cobranca && { cobranca: CobrancaConversaUtil.descreverParaIa(cobranca) }),
        },
        null,
        1,
    );
};
