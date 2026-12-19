import {
    calcularDiasValidade,
    calcularTotalItem,
    type ConteudoOrcamento,
    type DadosOrcamento,
    esquemaOrcamento,
    extrairDigitos,
    type ItemRascunho,
    type RascunhoOrcamento,
} from "@fechadin/shared";

import type { OperacaoIa, SaidaIa } from "../../integracoes/ia/ia.tarefas";
import { ErroApi } from "../../utils/erros";
import type { ImagensItens } from "../orcamentos/orcamento-arquivo.util";

const { cliente: esquemaCliente, itens: esquemaItens, pagamento, validade_dias, observacoes } = esquemaOrcamento.shape;
const { descricao, quantidade, unidade, valor_unitario_centavos } = esquemaItens.element.shape;

const ITENS_MAXIMOS = 200;

type ClienteIa = SaidaIa<"extracao_orcamento">["cliente"];
type ItemIa = SaidaIa<"extracao_orcamento">["itens"][number];
type CondicoesIa = Pick<
    SaidaIa<"extracao_orcamento">,
    "pagamento" | "validade_dias" | "observacoes" | "desconto_reais" | "desconto_percentual"
>;

/** Valores que a empresa usa quando a mensagem não diz outra coisa. */
export type PadroesEmpresa = {
    pagamento_padrao: string;
    validade_padrao_dias: number;
    observacoes_padrao: string | null;
} | null;

/** Rascunho com o que a pessoa precisa saber sobre o que não entrou nele. */
export type RascunhoConvertido = { rascunho: RascunhoOrcamento; avisos: string[] };

const VAZIO: RascunhoOrcamento = {
    cliente: { nome: "", telefone: "", email: "", documento: "" },
    itens: [],
    desconto_centavos: 0,
    desconto_percentual: null,
    pagamento: null,
    validade_dias: null,
    observacoes: "",
};

/** Arredonda pelo texto decimal, porque 1.005 * 100 em ponto flutuante dá 100.49999. */
const converterReais = (reais: number): number => Math.round(Number(`${reais}e2`));

const aceitar = <Valor>(
    esquema: { safeParse: (valor: unknown) => { success: boolean; data?: Valor } },
    valor: unknown,
): Valor | null => {
    const resultado = esquema.safeParse(valor);

    return resultado.success ? (resultado.data ?? null) : null;
};

/** Aplica só os campos preenchidos; um preço inválido vira preço que falta. */
const aplicarItem = (item: ItemRascunho, dados: Omit<ItemIa, "descricao"> & { descricao: string | null }) => {
    const preco =
        dados.valor_unitario_reais === null
            ? item.valor_unitario_centavos
            : aceitar(valor_unitario_centavos, converterReais(dados.valor_unitario_reais));
    const medida = dados.quantidade === null ? null : aceitar(quantidade, Number(dados.quantidade.toFixed(3)));

    return {
        descricao: aceitar(descricao, dados.descricao?.trim().slice(0, 500)) ?? item.descricao,
        quantidade: medida ?? item.quantidade,
        unidade: dados.unidade === null ? item.unidade : (aceitar(unidade, dados.unidade) ?? item.unidade),
        valor_unitario_centavos: preco,
        imagem_chave: item.imagem_chave,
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

const aplicarCondicoes = (rascunho: RascunhoOrcamento, dados: CondicoesIa): RascunhoOrcamento => {
    const mudaDesconto = dados.desconto_reais !== null || dados.desconto_percentual !== null;
    const percentual = dados.desconto_percentual;
    const desconto = mudaDesconto
        ? {
              desconto_percentual: percentual !== null && percentual > 0 && percentual <= 100 ? percentual : null,
              desconto_centavos: Math.max(0, converterReais(dados.desconto_reais ?? 0) || 0),
          }
        : {};

    return {
        ...rascunho,
        ...desconto,
        pagamento: aceitar(pagamento, dados.pagamento?.trim().slice(0, 200)) ?? rascunho.pagamento,
        validade_dias: aceitar(validade_dias, dados.validade_dias) ?? rascunho.validade_dias,
        observacoes:
            dados.observacoes === null
                ? rascunho.observacoes
                : (aceitar(observacoes, dados.observacoes.trim().slice(0, 1000)) ?? rascunho.observacoes),
    };
};

/** Só conta o item com preço. */
export const calcularItem = ({ quantidade, valor_unitario_centavos }: ItemRascunho): number => {
    return calcularTotalItem({ quantidade, valor_unitario_centavos: valor_unitario_centavos ?? 0 });
};

/** O desconto nunca passa da soma dos itens. */
export const calcularTotais = (rascunho: RascunhoOrcamento) => {
    const subtotal = rascunho.itens.reduce((soma, item) => soma + calcularItem(item), 0);
    const desconto =
        rascunho.desconto_percentual === null
            ? rascunho.desconto_centavos
            : Math.round((subtotal * rascunho.desconto_percentual) / 100);
    const descontoAplicado = Math.min(desconto, subtotal);

    return {
        subtotal_centavos: subtotal,
        desconto_centavos: descontoAplicado,
        total_centavos: subtotal - descontoAplicado,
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

/** Rascunho novo a partir da extração, com os padrões da empresa no que a mensagem não disse. */
export const criar = (dados: SaidaIa<"extracao_orcamento">, padroes: PadroesEmpresa): RascunhoConvertido => {
    const avisos: string[] = [];
    const base: RascunhoOrcamento = {
        ...VAZIO,
        pagamento: padroes?.pagamento_padrao ?? null,
        validade_dias: padroes?.validade_padrao_dias ?? null,
        observacoes: padroes?.observacoes_padrao ?? "",
    };
    const rascunho = {
        ...aplicarCondicoes(base, dados),
        cliente: aplicarCliente(base.cliente, dados.cliente, avisos),
        itens: dados.itens.map(criarItem),
    };

    return { rascunho: limitarItens(rascunho, avisos), avisos };
};

/** Aplica as operações sobre o rascunho; os números de item são sempre os do rascunho recebido. */
export const editar = (original: RascunhoOrcamento, operacoes: OperacaoIa[]): RascunhoConvertido => {
    const avisos: string[] = [];
    const itens: (ItemRascunho | null)[] = [...original.itens];
    const novos: ItemRascunho[] = [];
    let rascunho = original;

    for (const operacao of operacoes) {
        if (operacao.tipo === "adicionar_item") {
            novos.push(criarItem(operacao));
        } else if (operacao.tipo === "alterar_cliente") {
            rascunho = { ...rascunho, cliente: aplicarCliente(rascunho.cliente, operacao, avisos) };
        } else if (operacao.tipo === "alterar_condicoes") {
            rascunho = aplicarCondicoes(rascunho, operacao);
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
        imagem_chave: imagens[i] ?? null,
    })),
    desconto_centavos: conteudo.desconto_centavos,
    desconto_percentual: null,
    pagamento: conteudo.pagamento,
    validade_dias: calcularDiasValidade(conteudo.emitido_em, conteudo.valido_ate),
    observacoes: conteudo.observacoes ?? "",
});

/** Dados do orçamento, pelo mesmo schema da plataforma. Lança 422 quando falta algo ou um campo é inválido. */
export const converterParaOrcamento = (rascunho: RascunhoOrcamento): DadosOrcamento => {
    const resultado = esquemaOrcamento.safeParse({
        ...rascunho,
        desconto_centavos: calcularTotais(rascunho).desconto_centavos,
    });

    if (!resultado.success) {
        throw new ErroApi(422, resultado.error.issues[0]!.message);
    }

    return resultado.data;
};

/** Texto do rascunho para a IA, com os itens numerados a partir de 1 e os valores em reais. */
export const descreverParaIa = (rascunho: RascunhoOrcamento): string => {
    const { itens, cliente, desconto_centavos, desconto_percentual, ...condicoes } = rascunho;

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
            })),
            ...(desconto_percentual === null ? { desconto_reais: desconto_centavos / 100 } : { desconto_percentual }),
            ...condicoes,
        },
        null,
        1,
    );
};
