import { TAMANHO_MAXIMO_LOGO_BYTES, TIPOS_LOGO } from "@fechadin/shared";

const FORMATADOR_HORA = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const FORMATADOR_DIA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
const FORMATADOR_DIA_ANO = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const FORMATADOR_NOME_MES = new Intl.DateTimeFormat("pt-BR", { month: "long" });
const FORMATADOR_MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });

/** "hoje, 11:48", "ontem", "12/12" ou, em outro ano, "12/12/2025". */
export const formatarMomento = (data: string, agora = new Date()): string => {
    const momento = new Date(data);
    const ontem = new Date(agora);

    ontem.setDate(agora.getDate() - 1);

    if (momento.toDateString() === agora.toDateString()) {
        return `hoje, ${FORMATADOR_HORA.format(momento)}`;
    }

    if (momento.toDateString() === ontem.toDateString()) {
        return "ontem";
    }

    return momento.getFullYear() === agora.getFullYear()
        ? FORMATADOR_DIA.format(momento)
        : FORMATADOR_DIA_ANO.format(momento);
};

/** "Dezembro de 2026". */
export const formatarMes = (data: Date): string => {
    const mes = FORMATADOR_MES.format(data);

    return mes.charAt(0).toUpperCase() + mes.slice(1);
};

/** "novembro"; `deslocamento` -1 é o mês anterior ao de `data`. */
export const formatarNomeMes = (data: Date, deslocamento = 0): string => {
    return FORMATADOR_NOME_MES.format(new Date(data.getFullYear(), data.getMonth() + deslocamento, 1));
};

export const montarSaudacao = (agora: Date): string => {
    const hora = agora.getHours();

    if (hora < 5 || hora >= 18) {
        return "Boa noite";
    }

    return hora < 12 ? "Bom dia" : "Boa tarde";
};

/** Iniciais das duas primeiras palavras do nome, para o lugar do logo. */
export const extrairIniciais = (nome: string): string => {
    return nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((palavra) => palavra.charAt(0).toUpperCase())
        .join("");
};

/** Motivo para não enviar o arquivo; `null` quando ele pode seguir para a API. */
export const validarArquivoLogo = ({ type, size }: File): string | null => {
    if (!TIPOS_LOGO.some((tipo) => tipo === type)) {
        return "Envie um arquivo PNG, JPG ou WebP.";
    }

    return size > TAMANHO_MAXIMO_LOGO_BYTES ? "Essa imagem passa de 10 MB. Envie uma menor." : null;
};
