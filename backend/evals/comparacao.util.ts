import { extrairDigitos, type ItemRascunho, type RascunhoOrcamento } from "@fechadin/shared";

import type { SaidaIa } from "../src/integracoes/ia/ia.tarefas";
import * as RascunhoUtil from "../src/modulos/conversas/rascunho.util";
import type { CasoEdicao, CasoExtracao, OrcamentoEsperado } from "./caso.schemas";

/** Um campo conferido; o caso passa quando todos passam. */
export type Verificacao = { campo: string; ok: boolean; esperado: string; obtido: string };

/** Sem acento (inclusive "²" vira "2"), sem caixa e sem espaços, para comparar texto livre. */
export const normalizar = (texto: string): string => {
    return texto
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, "");
};

const exibir = (valor: unknown): string => (valor === null || valor === "" ? "(vazio)" : String(valor));

const verificar = (campo: string, ok: boolean, esperado: unknown, obtido: unknown): Verificacao => ({
    campo,
    ok,
    esperado: exibir(esperado),
    obtido: exibir(obtido),
});

const verificarIgual = (campo: string, esperado: unknown, obtido: unknown) => {
    return verificar(campo, esperado === obtido, esperado, obtido);
};

/** `null` exige o texto vazio; com termos, todos precisam aparecer. */
const verificarTermos = (campo: string, termos: string[] | null, obtido: string | null) => {
    const texto = normalizar(obtido ?? "");
    const ok = termos === null ? texto === "" : termos.every((termo) => texto.includes(normalizar(termo)));

    return verificar(campo, ok, termos === null ? null : termos.join(" + "), obtido);
};

const verificarItem = (posicao: number, esperado: OrcamentoEsperado["itens"][number], obtido?: ItemRascunho) => {
    const campo = `itens[${posicao + 1}]`;
    const unidades = [esperado.unidade].flat();

    return [
        verificarTermos(`${campo}.descricao`, esperado.descricao, obtido?.descricao ?? null),
        verificarIgual(`${campo}.quantidade`, esperado.quantidade, obtido?.quantidade ?? null),
        verificar(
            `${campo}.unidade`,
            obtido !== undefined && unidades.some((unidade) => normalizar(unidade) === normalizar(obtido.unidade)),
            unidades.map((unidade) => unidade || "(vazio)").join(" ou "),
            obtido?.unidade ?? null,
        ),
        verificarIgual(
            `${campo}.valor_unitario_centavos`,
            esperado.valor_unitario_centavos,
            obtido === undefined ? "(sem item)" : obtido.valor_unitario_centavos,
        ),
    ];
};

const compararDigitos = (campo: string, esperado: string | null, obtido: string) => {
    const digitos = extrairDigitos(obtido);

    return verificar(campo, extrairDigitos(esperado ?? "") === digitos, esperado, obtido);
};

/** Confere o rascunho que o código montou, com os totais calculados por `RascunhoUtil.calcularTotais`. */
export const compararOrcamento = (rascunho: RascunhoOrcamento, esperado: OrcamentoEsperado): Verificacao[] => {
    const { cliente } = rascunho;
    const totais = RascunhoUtil.calcularTotais(rascunho);
    const itens = esperado.itens.flatMap((item, i) => verificarItem(i, item, rascunho.itens[i]));

    return [
        verificarIgual("itens.quantidade", esperado.itens.length, rascunho.itens.length),
        ...itens,
        verificarTermos("cliente.nome", esperado.cliente.nome, cliente.nome),
        compararDigitos("cliente.telefone", esperado.cliente.telefone, cliente.telefone),
        verificar(
            "cliente.email",
            (esperado.cliente.email ?? "").toLowerCase() === cliente.email.toLowerCase(),
            esperado.cliente.email,
            cliente.email,
        ),
        compararDigitos("cliente.documento", esperado.cliente.documento, cliente.documento),
        verificarTermos("pagamento", esperado.pagamento, rascunho.pagamento),
        verificarIgual("validade_dias", esperado.validade_dias, rascunho.validade_dias),
        verificarTermos("observacoes", esperado.observacoes, rascunho.observacoes),
        verificarIgual("desconto_centavos", esperado.desconto_centavos, totais.desconto_centavos),
        verificarIgual("total_centavos", esperado.total_centavos, totais.total_centavos),
    ];
};

/** Mesma decisão da montagem: sem pedido ou sem itens, a conversa não vira rascunho. */
export const compararExtracao = (saida: SaidaIa<"extracao_orcamento">, caso: CasoExtracao): Verificacao[] => {
    const { esperado } = caso;
    const temPedido = saida.tem_pedido && saida.itens.length > 0;
    const pedido = verificarIgual("tem_pedido", esperado.tem_pedido, temPedido);

    if (!esperado.orcamento) {
        return [pedido];
    }

    return [pedido, ...compararOrcamento(RascunhoUtil.criar(saida, null).rascunho, esperado.orcamento)];
};

/** Rascunho do caso no formato da conversa, sem fotos. */
export const montarRascunhoAtual = (caso: CasoEdicao): RascunhoOrcamento => ({
    ...caso.orcamento_atual,
    itens: caso.orcamento_atual.itens.map((item) => ({ ...item, imagem_chave: null })),
});

/** As operações só valem com a intenção "alterar", como na montagem. */
export const compararEdicao = (saida: SaidaIa<"edicao_orcamento">, caso: CasoEdicao): Verificacao[] => {
    const { esperado } = caso;
    const intencao = verificarIgual("intencao", esperado.intencao, saida.intencao);

    if (!esperado.orcamento) {
        return [intencao];
    }

    const atual = montarRascunhoAtual(caso);
    const rascunho = saida.intencao === "alterar" ? RascunhoUtil.editar(atual, saida.operacoes).rascunho : atual;

    return [intencao, ...compararOrcamento(rascunho, esperado.orcamento)];
};

/**
 * Confere se o próprio caso é coerente: o total e o desconto escritos precisam ser os que o código calcula a
 * partir dos itens esperados. Devolve a mensagem do problema, ou `null`.
 */
export const conferirTotaisDoCaso = (esperado: OrcamentoEsperado): string | null => {
    const totais = RascunhoUtil.calcularTotais({
        cliente: { nome: "", telefone: "", email: "", documento: "" },
        itens: esperado.itens.map(({ quantidade, valor_unitario_centavos }) => ({
            descricao: "",
            quantidade,
            unidade: "",
            valor_unitario_centavos,
            imagem_chave: null,
        })),
        desconto_centavos: esperado.desconto_centavos,
        desconto_percentual: null,
        pagamento: null,
        validade_dias: null,
        observacoes: "",
    });

    return totais.total_centavos === esperado.total_centavos
        ? null
        : `total_centavos ${esperado.total_centavos} não bate com os itens e o desconto (${totais.total_centavos}).`;
};
