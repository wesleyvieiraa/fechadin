import { z } from "zod";

import { VALOR_MINIMO_COBRANCA_CENTAVOS } from "../constantes";
import { extrairDiaBrasilia } from "../datas";
import { formatarCentavos } from "../dinheiro";
import { limparDocumento, validarDocumento } from "../documentos";
import { MetodoPagamento, ResponsavelTaxa, TipoChavePix, TipoEmpresaConta, TipoValorEtapa } from "../enums/cobranca";
import { extrairDigitos } from "../telefone";
import { esquemaEnderecoCobranca } from "./assinatura";
import { esquemaFiltrosListagem } from "./listagem";

export const MAXIMO_ETAPAS_PAGAMENTO = 6;

/** Limite aceito por todas as bandeiras. */
export const PARCELAS_MAXIMAS_LINK = 12;

const TAMANHO_CPF = 11;

const esquemaEtapaPagamento = z.object({
    descricao: z.string().trim().min(1, "Dê um nome para a etapa.").max(40, "Use até 40 caracteres."),
    tipo: z.enum(TipoValorEtapa, "Escolha como calcular a etapa."),
    /** Porcentagem ou centavos, conforme `tipo`; vazio no restante. */
    valor: z.number("Informe quanto cobrar na etapa.").positive("Informe quanto cobrar na etapa.").nullable(),
});

export type EtapaCondicao = z.infer<typeof esquemaEtapaPagamento>;

/** A última etapa é sempre o restante, então a soma fecha com qualquer total. */
export const esquemaCondicoesCobranca = z
    .object({
        etapas: z
            .array(esquemaEtapaPagamento)
            .min(1, "Inclua pelo menos uma etapa.")
            .max(MAXIMO_ETAPAS_PAGAMENTO, `Use até ${MAXIMO_ETAPAS_PAGAMENTO} etapas.`),
        metodos: z
            .array(z.enum(MetodoPagamento))
            .min(1, "Escolha pelo menos uma forma de pagamento.")
            .refine((metodos) => new Set(metodos).size === metodos.length, "Há forma de pagamento repetida."),
        /** Máximo no cartão em cada etapa; 1 é à vista. */
        parcelas: z
            .number("Informe o número de parcelas.")
            .int("Informe o número de parcelas.")
            .min(1, "Use pelo menos 1 parcela.")
            .max(PARCELAS_MAXIMAS_LINK, `Use até ${PARCELAS_MAXIMAS_LINK} parcelas.`),
        taxa_por: z.enum(ResponsavelTaxa, "Escolha quem paga a taxa."),
    })
    .superRefine(({ etapas }, contexto) => {
        let soma = 0;

        etapas.forEach(({ tipo, valor }, i) => {
            const recusar = (campo: "tipo" | "valor", message: string) => {
                contexto.addIssue({ code: "custom", path: ["etapas", i, campo], message });
            };
            const ultima = i === etapas.length - 1;

            if (ultima !== (tipo === TipoValorEtapa.RESTANTE)) {
                recusar("tipo", "A última etapa, e só ela, cobra o restante.");
            } else if (!ultima && valor === null) {
                recusar("valor", "Informe quanto cobrar na etapa.");
            } else if (tipo === TipoValorEtapa.PERCENTUAL) {
                soma += valor!;

                if (Number(valor!.toFixed(2)) !== valor) {
                    recusar("valor", "Use até 2 casas na porcentagem.");
                } else if (soma >= 100) {
                    recusar("valor", "As etapas passam de 100%. Deixe algo para a última.");
                }
            } else if (tipo === TipoValorEtapa.VALOR) {
                if (!Number.isInteger(valor) || valor! < VALOR_MINIMO_COBRANCA_CENTAVOS) {
                    recusar("valor", `Use pelo menos ${formatarCentavos(VALOR_MINIMO_COBRANCA_CENTAVOS)}.`);
                }
            }
        });
    });

export type CondicoesCobranca = z.infer<typeof esquemaCondicoesCobranca>;

const documentoObrigatorio = z.string().transform(limparDocumento).refine(validarDocumento, "Confira o CPF ou CNPJ.");

const celular = z
    .string()
    .transform(extrairDigitos)
    .pipe(z.string().regex(/^[1-9]{2}9\d{8}$/, "Informe o celular com DDD."));

/** Ano, mês e dia de quem tem 18 anos completos em `hoje`. */
const obterLimiteMaioridade = (hoje: string) => `${Number(hoje.slice(0, 4)) - 18}${hoje.slice(4)}`;

/** Dados do titular da conta de recebimento; a data de nascimento vale no CPF e o tipo de empresa, no CNPJ. */
export const esquemaAtivarRecebimento = z
    .object({
        nome: z.string().trim().min(3, "Informe o nome do titular.").max(120, "Use até 120 caracteres."),
        documento: documentoObrigatorio,
        /** Dia no formato AAAA-MM-DD; vazio no CNPJ. */
        data_nascimento: z.union([z.literal(""), z.iso.date("Informe a data de nascimento.")]),
        tipo_empresa: z.enum(TipoEmpresaConta, "Escolha o tipo da empresa.").nullable(),
        email: z.email("Informe um e-mail válido.").max(254, "Informe um e-mail válido."),
        celular,
        renda_mensal_centavos: z
            .number("Informe quanto entra por mês.")
            .int("Informe quanto entra por mês.")
            .positive("Informe quanto entra por mês."),
        ...esquemaEnderecoCobranca.shape,
        aceite: z.literal(true, "Autorize a abertura da conta para continuar."),
    })
    .superRefine(({ documento, data_nascimento, tipo_empresa }, contexto) => {
        const pessoaFisica = documento.length === TAMANHO_CPF;

        if (pessoaFisica && !data_nascimento) {
            contexto.addIssue({ code: "custom", path: ["data_nascimento"], message: "Informe a data de nascimento." });
        } else if (pessoaFisica && data_nascimento > obterLimiteMaioridade(extrairDiaBrasilia(new Date()))) {
            contexto.addIssue({ code: "custom", path: ["data_nascimento"], message: "O titular precisa ter 18 anos." });
        }

        if (!pessoaFisica && !tipo_empresa) {
            contexto.addIssue({ code: "custom", path: ["tipo_empresa"], message: "Escolha o tipo da empresa." });
        }
    });

export type DadosAtivarRecebimento = z.infer<typeof esquemaAtivarRecebimento>;

const FORMATOS_CHAVE_PIX: Record<
    TipoChavePix,
    { limpar: (texto: string) => string; validar: (chave: string) => boolean }
> = {
    cpf: { limpar: limparDocumento, validar: (chave) => chave.length === TAMANHO_CPF && validarDocumento(chave) },
    cnpj: { limpar: limparDocumento, validar: (chave) => chave.length === 14 && validarDocumento(chave) },
    email: { limpar: (texto) => texto.trim().toLowerCase(), validar: (chave) => z.email().safeParse(chave).success },
    telefone: { limpar: extrairDigitos, validar: (chave) => celular.safeParse(chave).success },
    aleatoria: { limpar: (texto) => texto.trim().toLowerCase(), validar: (chave) => z.uuid().safeParse(chave).success },
};

/** A chave sai do schema só com o que o tipo dela usa. */
export const esquemaTransferencia = z
    .object({
        /** Gerado pela tela a cada pedido: repetir o mesmo não transfere de novo. */
        pedido_id: z.uuid("Abra a transferência de novo."),
        valor_centavos: z
            .number("Informe o valor.")
            .int("Informe o valor.")
            .positive("Informe o valor da transferência."),
        tipo_chave: z.enum(TipoChavePix, "Escolha o tipo da chave."),
        chave_pix: z.string().trim().min(1, "Informe a chave Pix.").max(254, "Confira a chave Pix."),
        senha: z.string().min(1, "Digite sua senha.").max(128, "Senha incorreta."),
    })
    .transform((dados) => ({ ...dados, chave_pix: FORMATOS_CHAVE_PIX[dados.tipo_chave].limpar(dados.chave_pix) }))
    .refine(({ tipo_chave, chave_pix }) => FORMATOS_CHAVE_PIX[tipo_chave].validar(chave_pix), {
        path: ["chave_pix"],
        message: "Confira a chave Pix.",
    });

export type DadosTransferencia = z.infer<typeof esquemaTransferencia>;

export const esquemaFiltrosTransferencias = esquemaFiltrosListagem.pick({ page: true, rows: true });

export type FiltrosTransferencias = z.infer<typeof esquemaFiltrosTransferencias>;

/** Escolha de quem paga; o documento só é exigido quando o cadastro do cliente não tem um. */
export const esquemaPagarEtapa = z.object({
    metodo: z.enum(MetodoPagamento, "Escolha como pagar."),
    parcelas: z
        .number("Escolha as parcelas.")
        .int("Escolha as parcelas.")
        .min(1, "Escolha as parcelas.")
        .max(PARCELAS_MAXIMAS_LINK, "Escolha as parcelas."),
    documento: z.union([z.literal(""), documentoObrigatorio]),
});

export type DadosPagarEtapa = z.infer<typeof esquemaPagarEtapa>;
