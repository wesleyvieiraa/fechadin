import { extrairDigitos, type ItemRascunho, type RascunhoConversa, type RascunhoOrcamento } from "@fechadin/shared";

import type { RespostaModelo, SaidaIa } from "../src/integracoes/ia/ia.tarefas";
import * as RascunhoConversaUtil from "../src/modulos/conversas/rascunho-conversa.util";
import * as RascunhoUtil from "../src/modulos/conversas/rascunho.util";
import type { Caso, CasoEdicao, CasoExtracao, OrcamentoEsperado } from "./caso.schemas";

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
        verificarIgual(
            `${campo}.desconto_centavos`,
            esperado.desconto_centavos,
            obtido === undefined ? "(sem item)" : RascunhoUtil.calcularItem(obtido).desconto_centavos,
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
        verificarIgual("parcelas", esperado.parcelas, rascunho.parcelas ?? null),
        verificarIgual("acrescimo_percentual", esperado.acrescimo_percentual, rascunho.acrescimo_percentual ?? null),
        verificarIgual("validade_dias", esperado.validade_dias, rascunho.validade_dias),
        verificarTermos("observacoes", esperado.observacoes, rascunho.observacoes),
        verificarIgual("desconto_centavos", esperado.desconto_centavos, totais.desconto_centavos),
        verificarIgual("total_centavos", esperado.total_centavos, totais.total_centavos),
    ];
};

/** Confere os orçamentos na ordem; o prefixo só entra quando há mais de um. */
const compararOrcamentos = (rascunhos: RascunhoConversa[], esperados: OrcamentoEsperado[]): Verificacao[] => {
    const campos = esperados.flatMap((esperado, i) => {
        const obtido = rascunhos[i];
        const prefixo = esperados.length > 1 ? `orcamentos[${i + 1}].` : "";
        const verificacoes = obtido
            ? compararOrcamento(obtido.rascunho, esperado)
            : [verificar("existe", false, "sim", "não")];

        return verificacoes.map((verificacao) => ({ ...verificacao, campo: `${prefixo}${verificacao.campo}` }));
    });

    return [verificarIgual("orcamentos.quantidade", esperados.length, rascunhos.length), ...campos];
};

const compararPergunta = (esperada: boolean, obtida: string | null) => {
    return verificar("pergunta", esperada === Boolean(obtida), esperada ? "(alguma)" : null, obtida);
};

/** Confere a resposta à proposta e as mudanças, sem depender da ordem; o tom exato da cor não conta. */
const compararModelo = (esperado: Caso["esperado"]["modelo"], obtido: RespostaModelo): Verificacao[] => {
    const listar = (mudancas: { campo: string; valor?: string }[]) => {
        const textos = mudancas.map(({ campo, valor }) => {
            const conhecido = esperado.mudancas.some(
                (mudanca) => mudanca.campo === campo && mudanca.valor === undefined,
            );
            const aceito = conhecido && (valor === undefined || /^#[0-9a-f]{6}$/i.test(valor));

            return aceito ? `${campo}=(cor)` : `${campo}=${valor ?? ""}`;
        });

        return textos.sort().join(", ");
    };

    return [
        verificarIgual("modelo.proposta", esperado.proposta, obtido.proposta),
        verificarIgual("modelo.mudancas", listar(esperado.mudancas), listar(obtido.mudancas)),
    ];
};

/** Mesma decisão da montagem: sem pedido ou sem orçamento aproveitável, a conversa não vira rascunho. */
export const compararExtracao = (saida: SaidaIa<"extracao_orcamento">, caso: CasoExtracao): Verificacao[] => {
    const { esperado } = caso;
    const { rascunhos } = RascunhoConversaUtil.criar(saida, null);
    const pedido = verificarIgual("tem_pedido", esperado.tem_pedido, rascunhos.length > 0);
    const modelo = compararModelo(esperado.modelo, saida.modelo);

    return esperado.tem_pedido
        ? [
              pedido,
              compararPergunta(esperado.pergunta, saida.pergunta),
              ...compararOrcamentos(rascunhos, esperado.orcamentos),
              ...modelo,
          ]
        : [pedido, ...modelo];
};

/** Orçamentos do caso no formato da conversa, sem fotos. */
export const montarAtuais = ({ orcamentos_atuais }: CasoEdicao) => {
    const converter = ({ titulo, ja_gerado, ...rascunho }: CasoEdicao["orcamentos_atuais"][number]) => ({
        titulo,
        orcamento_id: ja_gerado ? "gerado" : null,
        rascunho: { ...rascunho, itens: rascunho.itens.map((item) => ({ ...item, imagem_chave: null })) },
    });

    return {
        em_montagem: orcamentos_atuais.filter(({ ja_gerado }) => !ja_gerado).map(converter),
        gerados: orcamentos_atuais.filter(({ ja_gerado }) => ja_gerado).map(converter),
    };
};

/** As operações só valem com a intenção "alterar", como na montagem. */
export const compararEdicao = (saida: SaidaIa<"edicao_orcamento">, caso: CasoEdicao): Verificacao[] => {
    const { esperado } = caso;
    const intencao = verificarIgual("intencao", esperado.intencao, saida.intencao);
    const modelo = compararModelo(esperado.modelo, saida.modelo);

    if (esperado.intencao === "confirmar") {
        const total = caso.orcamentos_atuais.filter(({ ja_gerado }) => !ja_gerado).length;
        const listar = (numeros: number[]) => {
            const escolhidos = numeros.length > 0 ? numeros : Array.from({ length: total }, (_, i) => i + 1);

            return [...escolhidos].sort((primeiro, segundo) => primeiro - segundo).join(", ");
        };

        return [
            intencao,
            verificarIgual("confirmados", listar(esperado.confirmados), listar(saida.confirmados)),
            ...modelo,
        ];
    }

    if (esperado.intencao !== "alterar") {
        return [intencao, ...modelo];
    }

    const { em_montagem, gerados } = montarAtuais(caso);
    const operacoes = saida.intencao === "alterar" ? saida.operacoes : [];
    const { rascunhos } = RascunhoConversaUtil.editar(em_montagem, gerados, operacoes);

    return [
        intencao,
        compararPergunta(esperado.pergunta, saida.pergunta),
        ...compararOrcamentos(rascunhos, esperado.orcamentos),
        ...modelo,
    ];
};

/**
 * Confere se o próprio caso é coerente: o total e o desconto escritos precisam ser os que o código calcula a
 * partir dos itens esperados. Devolve a mensagem do problema, ou `null`.
 */
export const conferirTotaisDoCaso = (esperado: OrcamentoEsperado): string | null => {
    const totais = RascunhoUtil.calcularTotais({
        cliente: { nome: "", telefone: "", email: "", documento: "" },
        itens: esperado.itens.map(({ quantidade, valor_unitario_centavos, desconto_centavos }) => ({
            descricao: "",
            quantidade,
            unidade: "",
            valor_unitario_centavos,
            desconto_centavos,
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
