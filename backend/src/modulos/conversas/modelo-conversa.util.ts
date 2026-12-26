import {
    type AlteracaoModelo,
    CampoOrcamento,
    type DadosTemplate,
    esquemaTemplate,
    type FonteTemplate,
    type FormatoPdf,
    type LayoutTemplate,
} from "@fechadin/shared";

import type { RespostaModelo } from "../../integracoes/ia/ia.tarefas";

/** Mudança como a IA devolve: `valor` é texto em todos os campos e é conferido aqui. */
export type MudancaModeloIa = RespostaModelo["mudancas"][number];

type ModeloAtual = Pick<DadosTemplate, "campos_visiveis"> & { personalizavel: boolean };

/** `falta_logo`: a pessoa pediu para trocar o logo e não mandou a imagem. */
export type ModeloConvertido = { alteracao: AlteracaoModelo | null; avisos: string[]; falta_logo: boolean };

const LIMITE_NOME_COR = 30;

const FORA_DO_PLANO =
    "No seu plano dá para mudar o logo, a cor principal e o formato do PDF. O resto do modelo muda nos planos com template próprio.";

const NOMES_LAYOUT: Record<LayoutTemplate, string> = {
    moderno: "Moderno",
    classico: "Clássico",
    minimalista: "Minimalista",
    catalogo: "Catálogo",
};
const NOMES_FONTE: Record<FonteTemplate, string> = { moderna: "Moderna", classica: "Clássica", forte: "Forte" };
const NOMES_FORMATO: Record<FormatoPdf, string> = { celular: "para celular", a4: "A4" };
const NOMES_CAMPO: Record<CampoOrcamento, string> = {
    documento_cliente: "CPF ou CNPJ do cliente",
    validade: "validade",
    pagamento: "forma de pagamento",
    observacoes: "observações",
    assinatura: "linhas para assinatura",
};

const CAMPOS_LIVRES: MudancaModeloIa["campo"][] = ["logo", "cor_principal", "formato_envio"];

const VAZIA: AlteracaoModelo = { dados: {}, nomes_cores: {} };

const limparNome = (nome: string) => {
    return nome
        .replace(/[^\p{L}\p{N} -]/gu, "")
        .trim()
        .slice(0, LIMITE_NOME_COR);
};

const mudarCampo = (atuais: CampoOrcamento[], { campo, valor }: MudancaModeloIa): CampoOrcamento[] | null => {
    const escolhido = Object.values(CampoOrcamento).find((opcao) => opcao === valor);

    if (!escolhido) {
        return null;
    }

    const outros = atuais.filter((opcao) => opcao !== escolhido);

    return campo === "mostrar" ? [...outros, escolhido] : outros;
};

/** Valor já validado do campo que a mudança altera; `null` quando a IA devolveu algo que o modelo não aceita. */
const converterDados = (mudanca: MudancaModeloIa, camposAtuais: CampoOrcamento[]): Partial<DadosTemplate> | null => {
    const { campo, valor } = mudanca;

    if (campo === "logo") {
        return null;
    }

    if (campo === "mostrar" || campo === "esconder") {
        const campos = mudarCampo(camposAtuais, mudanca);

        return campos && { campos_visiveis: campos };
    }

    const { success, data } = esquemaTemplate.shape[campo].safeParse(
        campo === "cor_secundaria" && valor === "nenhuma" ? null : valor,
    );

    return success ? { [campo]: data } : null;
};

/**
 * Soma as mudanças da IA às que já estavam propostas. `logos` são os arquivos das imagens enviadas à IA, na ordem.
 * O que o plano não libera e o valor inválido ficam de fora, com aviso; `alteracao` é `null` quando não sobra nada.
 */
export const converter = (
    mudancas: MudancaModeloIa[],
    logos: string[],
    atual: ModeloAtual,
    proposta: AlteracaoModelo | null,
): ModeloConvertido => {
    const avisos = new Set<string>();
    let alteracao = proposta ?? VAZIA;
    let faltaLogo = false;
    let mudou = false;

    for (const mudanca of mudancas) {
        const { campo, valor, nome_cor } = mudanca;

        if (!atual.personalizavel && !CAMPOS_LIVRES.includes(campo)) {
            avisos.add(FORA_DO_PLANO);

            continue;
        }

        if (campo === "logo") {
            const chave = valor === "nenhum" ? null : logos[Number(valor) - 1];

            if (chave === undefined) {
                faltaLogo = true;
            } else {
                alteracao = { ...alteracao, logo_chave: chave };
                mudou = true;
            }

            continue;
        }

        const dados = converterDados(mudanca, alteracao.dados.campos_visiveis ?? atual.campos_visiveis);

        if (!dados) {
            avisos.add("Não consegui entender uma das mudanças do modelo.");

            continue;
        }

        alteracao = { ...alteracao, dados: { ...alteracao.dados, ...dados } };
        mudou = true;

        if (campo === "cor_principal" || campo === "cor_secundaria") {
            alteracao = { ...alteracao, nomes_cores: { ...alteracao.nomes_cores, [campo]: limparNome(nome_cor) } };
        }
    }

    return { alteracao: mudou ? alteracao : null, avisos: [...avisos], falta_logo: faltaLogo };
};

const descreverCor = (cor: string, nome: string | undefined) => (nome ? `${nome} (${cor})` : cor);

/** Uma linha para cada mudança da proposta. */
export const listarMudancas = (
    { dados, logo_chave, nomes_cores }: AlteracaoModelo,
    camposAtuais: CampoOrcamento[],
): string[] => {
    const { cor_principal, cor_secundaria, layout, fonte, campos_visiveis, formato_envio } = dados;
    const listarCampos = (campos: CampoOrcamento[], outros: CampoOrcamento[]) => {
        return campos
            .filter((campo) => !outros.includes(campo))
            .map((campo) => NOMES_CAMPO[campo])
            .join(", ");
    };
    const mostrados = campos_visiveis && listarCampos(campos_visiveis, camposAtuais);
    const escondidos = campos_visiveis && listarCampos(camposAtuais, campos_visiveis);

    return [
        logo_chave && "Logo: a imagem que você mandou",
        logo_chave === null && "Logo: sem logo",
        cor_principal && `Cor principal: ${descreverCor(cor_principal, nomes_cores.cor_principal)}`,
        cor_secundaria && `Cor de apoio: ${descreverCor(cor_secundaria, nomes_cores.cor_secundaria)}`,
        cor_secundaria === null && "Cor de apoio: nenhuma",
        layout && `Modelo: ${NOMES_LAYOUT[layout]}`,
        fonte && `Fonte: ${NOMES_FONTE[fonte]}`,
        formato_envio && `PDF no WhatsApp: ${NOMES_FORMATO[formato_envio]}`,
        mostrados && `Mostrar: ${mostrados}`,
        escondidos && `Esconder: ${escondidos}`,
    ].filter((linha): linha is string => Boolean(linha));
};
