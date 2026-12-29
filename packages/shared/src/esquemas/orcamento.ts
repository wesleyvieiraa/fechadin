import { z } from "zod";

import { SituacaoOrcamento } from "../enums/situacao-orcamento";
import { esquemaClienteOrcamento } from "./cliente";
import { esquemaCondicoesCobranca } from "./cobranca";
import { esquemaCondicoesEmpresa } from "./dados-empresa";
import { calcularValorItem } from "../orcamento";
import { esquemaFiltrosListagem } from "./listagem";
import { camposParcelamento, exigirParcelamentoCompleto } from "./parcelamento";

const VALOR_MAXIMO_CENTAVOS = 10_000_000_000;

export const esquemaItemOrcamento = z
    .object({
        descricao: z.string().trim().min(1, "Descreva o item.").max(500, "Use até 500 caracteres no item."),
        quantidade: z
            .number("Informe a quantidade.")
            .positive("A quantidade precisa ser maior que zero.")
            .max(1_000_000, "Essa quantidade é grande demais.")
            .refine((quantidade) => Number(quantidade.toFixed(3)) === quantidade, "Use até 3 casas na quantidade."),
        /** Ex.: "m²", "un", "h"; vazio quando o item não tem unidade. */
        unidade: z.string().trim().max(10, "Use até 10 caracteres na unidade."),
        valor_unitario_centavos: z
            .number("Informe o valor do item.")
            .int("Informe o valor do item.")
            .nonnegative("O valor não pode ser negativo.")
            .max(VALOR_MAXIMO_CENTAVOS, "Esse valor é grande demais."),
        /** Sobre a quantidade toda, não por unidade; vazio quando o item não tem desconto. */
        desconto_centavos: z
            .number("Informe o desconto.")
            .int("Informe o desconto.")
            .nonnegative("O desconto não pode ser negativo.")
            .nullish(),
    })
    .refine((item) => (item.desconto_centavos ?? 0) <= calcularValorItem(item), {
        path: ["desconto_centavos"],
        message: "O desconto é maior que o valor do item.",
    });

export type DadosItemOrcamento = z.infer<typeof esquemaItemOrcamento>;

export const esquemaOrcamento = z
    .object({
        cliente: esquemaClienteOrcamento,
        itens: z
            .array(esquemaItemOrcamento)
            .min(1, "Inclua pelo menos um item.")
            .max(200, "Use até 200 itens por orçamento."),
        desconto_centavos: z
            .number("Informe o desconto.")
            .int("Informe o desconto.")
            .nonnegative("O desconto não pode ser negativo."),
        /** Texto livre, obrigatório sem `cobranca`; com ela, o sistema escreve o texto. */
        pagamento: z.string().trim().max(200, "Use até 200 caracteres."),
        ...camposParcelamento,
        cobranca: esquemaCondicoesCobranca.nullish(),
        validade_dias: esquemaCondicoesEmpresa.shape.validade_padrao_dias,
        observacoes: esquemaCondicoesEmpresa.shape.observacoes_padrao,
    })
    .refine(({ pagamento, cobranca }) => Boolean(pagamento || cobranca), {
        path: ["pagamento"],
        message: "Informe a forma de pagamento.",
    })
    .superRefine(exigirParcelamentoCompleto("parcelas", "acrescimo_percentual"));

export type DadosOrcamento = z.infer<typeof esquemaOrcamento>;

/** A busca vale para o nome do cliente, a descrição dos itens e o número. */
export const esquemaFiltrosOrcamentos = esquemaFiltrosListagem.extend({
    situacao: z.enum(SituacaoOrcamento),
    /** Só os orçamentos deste cliente. */
    cliente_id: z.uuid("Cliente inválido.").optional(),
});

export type FiltrosOrcamentos = z.infer<typeof esquemaFiltrosOrcamentos>;
