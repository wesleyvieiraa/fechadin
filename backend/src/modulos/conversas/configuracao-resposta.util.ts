import {
    type ConfiguracaoConversa,
    CORES_MARCA,
    esquemaCondicoesEmpresa,
    esquemaContatoEmpresa,
    EtapaConfiguracao,
    EtapaConversa,
    limparDocumento,
    type Uf,
    UFS,
    validarDocumento,
} from "@fechadin/shared";

import * as ComandoUtil from "./comando.util";

/** O que veio junto com o texto; `outra` é qualquer arquivo que não seja imagem. */
export type MidiaResposta = "imagem" | "outra" | null;

export type Resposta =
    | { tipo: "parar" }
    | { tipo: "pular" | "logo" | "sugestao" }
    | { tipo: "valor"; valor: string }
    | { tipo: "cep"; cep: string; numero: string }
    | { tipo: "cidade"; cidade: string; uf: Uf }
    | { tipo: "invalida"; motivo: string };

type Interpretador = (texto: string, limpo: string, configuracao: ConfiguracaoConversa) => Resposta | null;

export const OPCOES_PAGAMENTO = ["À vista no Pix", "50% de sinal e 50% na entrega", "Na entrega do serviço"];

const PULAR = ["pular", "pula", "proximo", "proxima", "nao", "nao tenho", "nao tenho logo", "sem logo", "depois"];
const PARAR = ["parar", "para", "chega", "agora nao", "deixa para depois", "deixa pra depois"];

/** Palavras de quem está falando de um orçamento, não respondendo à pergunta. */
const FALA_DE_ORCAMENTO =
    /\b(?:orcamentos?|clientes?|itens?|item|pronto|mud[ae]r?|troc[ae]r?|troque|alter[ae]r?|tir[ae]r?|remov[ae]r?|coloc[ae]r?|coloque|inclu[ai]r?|adicion[ae]r?|copi[ae]r?|faz|faca|bot[ae]r?)\b/;
const TEM_VALOR = /r\$|\breais\b|\breal\b|\d{3,}|\d\s?(?:m2|m²|metros?|un|unidades?)\b/;
const FORMA_PAGAMENTO =
    /\b(?:pix|dinheiro|cartao|credito|debito|boleto|cheque|transferencia|deposito|entrada|sinal|a vista|parcel\w*|vezes|\d+x|entrega|adiantado)\b/;

const OUTRAS_CORES: Record<string, string> = {
    preto: "#1a1b1f",
    cinza: "#5c606b",
    marrom: "#7a4a22",
    laranja: "#c2571a",
    amarelo: "#b8860b",
    dourado: "#a67c1e",
    roxo: "#5b3a8c",
    rosa: "#b8326b",
    vinho: "#6e1f35",
};
const CORES: Record<string, string> = {
    ...OUTRAS_CORES,
    ...Object.fromEntries(CORES_MARCA.map(({ nome, valor }) => [ComandoUtil.limpar(nome), valor])),
};

const MINUSCULAS_CIDADE = ["de", "da", "do", "das", "dos", "e"];

const aceitaSugestao = (texto: string) => ComandoUtil.identificar(texto) === "confirmar";

const invalidar = (motivo: string): Resposta => ({ tipo: "invalida", motivo });

const interpretarCor: Interpretador = (texto, limpo, { cor_sugerida }) => {
    const nome = limpo.replace(/^(?:cor |a |o )+/, "");
    const codigo = /^#?([0-9a-f]{6})$/i.exec(texto)?.[1];
    const valor = codigo ? `#${codigo.toLowerCase()}` : Object.hasOwn(CORES, nome) ? CORES[nome] : undefined;

    if (valor) {
        return { tipo: "valor", valor };
    }

    if (cor_sugerida && aceitaSugestao(texto)) {
        return { tipo: "sugestao" };
    }

    return /^#?[a-z0-9]{1,15}(?: (?:claro|escuro|marinho|bebe|musgo))?$/.test(nome)
        ? invalidar("Não conheço essa cor.")
        : null;
};

const interpretarDocumento: Interpretador = (_texto, limpo) => {
    const documento = limparDocumento(limpo.replace(/^(?:meu |o )*(?:cpf|cnpj)\b/, ""));

    if (validarDocumento(documento)) {
        return { tipo: "valor", valor: documento };
    }

    return /^\d{9,16}$/.test(documento) && !/[a-z]{3}/.test(limpo) ? invalidar("Confira o CPF ou CNPJ.") : null;
};

const interpretarTelefone: Interpretador = (texto) => {
    if (aceitaSugestao(texto)) {
        return { tipo: "sugestao" };
    }

    if (!/^[\d\s()+.-]{8,22}$/.test(texto)) {
        return null;
    }

    const digitos = texto.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
    const { data } = esquemaContatoEmpresa.shape.telefone.safeParse(digitos);

    return data ? { tipo: "valor", valor: data } : invalidar("Informe o telefone com DDD.");
};

const interpretarEmail: Interpretador = (texto) => {
    if (aceitaSugestao(texto)) {
        return { tipo: "sugestao" };
    }

    if (!/^\S*@\S*$/.test(texto)) {
        return null;
    }

    const { data } = esquemaContatoEmpresa.shape.email.safeParse(texto.toLowerCase());

    return data ? { tipo: "valor", valor: data } : invalidar("Informe um e-mail válido.");
};

const formatarCidade = (cidade: string): string => {
    return cidade
        .toLowerCase()
        .split(/\s+/)
        .map((palavra) => {
            return MINUSCULAS_CIDADE.includes(palavra) ? palavra : palavra.charAt(0).toUpperCase() + palavra.slice(1);
        })
        .join(" ");
};

const interpretarEndereco: Interpretador = (texto) => {
    const cep =
        /^(?:cep:?\s*)?(\d{2}\.?\d{3})[-\s]?(\d{3})(?:[\s,]+(?:n[º°o.]*\s*|n[uú]mero\s+)?(\d{1,6}[a-z]?))?$/i.exec(
            texto,
        );

    if (cep) {
        return { tipo: "cep", cep: `${cep[1]!.replace(".", "")}${cep[2]}`, numero: cep[3] ?? "" };
    }

    const [, cidade = "", sigla = ""] = /^([^\d\n,/]{2,80}?)\s*[\s,/-]\s*([a-z]{2})$/i.exec(texto) ?? [];
    const uf = UFS.find((opcao) => opcao === sigla.toUpperCase());

    if (uf && cidade.split(/\s+/).length <= 6) {
        return { tipo: "cidade", cidade: formatarCidade(cidade), uf };
    }

    return /^[\d.\s-]{5,12}$/.test(texto) ? invalidar("Informe os 8 dígitos do CEP.") : null;
};

const interpretarPagamento: Interpretador = (texto, limpo) => {
    const opcao = OPCOES_PAGAMENTO[Number(limpo) - 1];

    if (opcao) {
        return { tipo: "valor", valor: opcao };
    }

    if (!FORMA_PAGAMENTO.test(limpo) || TEM_VALOR.test(limpo)) {
        return null;
    }

    const { data } = esquemaCondicoesEmpresa.shape.pagamento_padrao.safeParse(texto.replace(/\s+/g, " "));

    return data ? { tipo: "valor", valor: data.charAt(0).toUpperCase() + data.slice(1) } : null;
};

const interpretarValidade: Interpretador = (_texto, limpo) => {
    const dias = /^(\d{1,4})(?: dias?)?$/.exec(limpo)?.[1];

    if (!dias) {
        return null;
    }

    const { error } = esquemaCondicoesEmpresa.shape.validade_padrao_dias.safeParse(Number(dias));

    return error ? invalidar(error.issues[0]!.message) : { tipo: "valor", valor: String(Number(dias)) };
};

/** Só com o prefixo: qualquer outro texto poderia ser um pedido, e a observação sai em todos os orçamentos. */
const interpretarObservacoes: Interpretador = (texto) => {
    const observacoes = /^obs(?:erva[cç](?:[aã]o|[oõ]es))?\.?\s*:\s*(.+)$/is.exec(texto)?.[1];

    if (!observacoes) {
        return null;
    }

    const { data, error } = esquemaCondicoesEmpresa.shape.observacoes_padrao.safeParse(observacoes);

    return error ? invalidar(error.issues[0]!.message) : { tipo: "valor", valor: data };
};

const INTERPRETADORES: Record<EtapaConfiguracao, Interpretador> = {
    logo: () => null,
    cor: interpretarCor,
    documento: interpretarDocumento,
    telefone: interpretarTelefone,
    email: interpretarEmail,
    endereco: interpretarEndereco,
    pagamento: interpretarPagamento,
    validade: interpretarValidade,
    observacoes: interpretarObservacoes,
};

const LEGENDA_LOGO =
    /^(?:(?:esse|esta|este|essa|segue|aqui|meu|minha|nosso|nossa|e|o|a) )*(?:logo|logotipo|logomarca|marca)$/;

/**
 * Lê a mensagem como resposta à pergunta da configuração. Devolve `null` quando a configuração não está em
 * andamento, há um orçamento em montagem ou a mensagem é outro assunto.
 */
export const interpretar = (
    { etapa, configuracao }: { etapa: EtapaConversa; configuracao: ConfiguracaoConversa | null },
    textoOriginal: string,
    midia: MidiaResposta,
): Resposta | null => {
    if (!configuracao || etapa !== EtapaConversa.LIVRE || midia === "outra") {
        return null;
    }

    const texto = textoOriginal.trim();
    const limpo = ComandoUtil.limpar(texto);

    if (midia === "imagem") {
        const ehLogo = configuracao.etapa === EtapaConfiguracao.LOGO && (!limpo || LEGENDA_LOGO.test(limpo));

        return ehLogo ? { tipo: "logo" } : null;
    }

    if (PULAR.includes(limpo)) {
        return { tipo: "pular" };
    }

    if (PARAR.includes(limpo)) {
        return { tipo: "parar" };
    }

    if (!limpo || (configuracao.etapa !== EtapaConfiguracao.OBSERVACOES && FALA_DE_ORCAMENTO.test(limpo))) {
        return null;
    }

    return INTERPRETADORES[configuracao.etapa](texto, limpo, configuracao);
};
