import {
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type DadosCondicoesEmpresa,
    type DadosContatoEmpresa,
    type DadosEmpresa,
    type DadosMarcaEmpresa,
    formatarWaId,
} from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

const PARCELAS_SEM_JUROS = 12;
const SUGESTAO_SEM_JUROS = `${PARCELAS_SEM_JUROS}x sem juros`;

export const SUGESTOES_PAGAMENTO = [
    "À vista no Pix",
    "50% de sinal e 50% na entrega",
    "Na entrega do serviço",
    SUGESTAO_SEM_JUROS,
    "12x com taxa",
];

export const SUGESTOES_VALIDADE = [7, 15, 30];

const SEPARADOR_PAGAMENTO = " ou ";

const separarPagamentos = (texto: string): string[] => {
    return texto
        .split(/\s+ou\s+/i)
        .map((parte) => parte.trim())
        .filter(Boolean);
};

const saoIguais = (texto: string, outro: string) => texto.toLowerCase() === outro.toLowerCase();

export const possuiPagamento = (texto: string, sugestao: string): boolean => {
    return separarPagamentos(texto).some((parte) => saoIguais(parte, sugestao));
};

/** Acrescenta a sugestão ao texto, ou a tira se já estiver nele; o que foi escrito à mão continua. */
export const alternarPagamento = (texto: string, sugestao: string): string => {
    const partes = separarPagamentos(texto);
    const restantes = partes.filter((parte) => !saoIguais(parte, sugestao));

    if (restantes.length === partes.length) {
        const minuscula = sugestao.charAt(0).toLowerCase() + sugestao.slice(1);

        return partes.length ? [...partes, minuscula].join(SEPARADOR_PAGAMENTO) : sugestao;
    }

    const restante = restantes.join(SEPARADOR_PAGAMENTO);

    return restante.charAt(0).toUpperCase() + restante.slice(1);
};

type ParcelasPadrao = { parcelas?: number | null; acrescimo?: number | null };

/** Marcar "12x sem juros" preenche as parcelas ainda vazias; desmarcar limpa as que ela preencheu. */
export const ajustarParcelas = (atuais: ParcelasPadrao, sugestao: string, texto: string): ParcelasPadrao => {
    const { parcelas, acrescimo } = atuais;

    if (sugestao !== SUGESTAO_SEM_JUROS) {
        return atuais;
    }

    if (possuiPagamento(texto, sugestao)) {
        const vazias = typeof parcelas !== "number" && typeof acrescimo !== "number";

        return vazias ? { parcelas: PARCELAS_SEM_JUROS, acrescimo: 0 } : atuais;
    }

    return parcelas === PARCELAS_SEM_JUROS && acrescimo === 0 ? { parcelas: null, acrescimo: null } : atuais;
};

/** Diz se o texto é formado só por sugestões prontas, sem nada escrito à mão. */
export const temSoSugestoes = (texto: string): boolean => {
    return separarPagamentos(texto).every((parte) =>
        SUGESTOES_PAGAMENTO.some((sugestao) => saoIguais(parte, sugestao)),
    );
};

export const montarMarca = (empresa: DadosEmpresa): DefaultValues<DadosMarcaEmpresa> => ({
    nome: empresa.nome,
    documento: aplicarMascaraDocumento(empresa.documento ?? ""),
    ramo: empresa.ramo,
    ramo_outro: empresa.ramo_outro ?? "",
    cor_principal: empresa.cor_principal ?? undefined,
});

/** Enquanto o contato não foi salvo, parte do WhatsApp e do e-mail da conta. */
export const montarContato = (empresa: DadosEmpresa, emailConta: string): DefaultValues<DadosContatoEmpresa> => ({
    telefone: empresa.telefone ? aplicarMascaraTelefone(empresa.telefone) : formatarWaId(empresa.wa_id),
    email: empresa.telefone ? (empresa.email ?? "") : emailConta,
    cep: aplicarMascaraCep(empresa.cep ?? ""),
    logradouro: empresa.logradouro ?? "",
    numero: empresa.numero ?? "",
    complemento: empresa.complemento ?? "",
    bairro: empresa.bairro ?? "",
    cidade: empresa.cidade ?? "",
    uf: empresa.uf ?? undefined,
});

export const montarCondicoes = (empresa: DadosEmpresa): DefaultValues<DadosCondicoesEmpresa> => ({
    pagamento_padrao: empresa.pagamento_padrao ?? "",
    parcelas_padrao: empresa.parcelas_padrao,
    acrescimo_padrao_percentual: empresa.acrescimo_padrao_percentual,
    validade_padrao_dias: empresa.validade_padrao_dias ?? undefined,
    observacoes_padrao: empresa.observacoes_padrao ?? "",
});
