import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type Cliente,
    type DadosCliente,
    extrairDigitos,
    formatarCentavos,
    montarWaId,
    type ResumoCliente,
} from "@fechadin/shared";

export const CLIENTES_POR_PAGINA = 20;

export const ORCAMENTOS_POR_PAGINA = 10;

export const montarValores = (cliente?: Cliente): DadosCliente => ({
    nome: cliente?.nome ?? "",
    telefone: aplicarMascaraTelefone(cliente?.telefone ?? ""),
    email: cliente?.email ?? "",
    documento: aplicarMascaraDocumento(cliente?.documento ?? ""),
    endereco: cliente?.endereco ?? "",
});

/** Conversa com o cliente, sem texto pronto. */
export const montarUrlWhatsapp = (telefone: string): string => `https://wa.me/${montarWaId(telefone)}`;

const contar = (total: number, singular: string, plural: string): string => {
    return `${total.toLocaleString("pt-BR")} ${total === 1 ? singular : plural}`;
};

export const descreverTotalClientes = (total: number): string => contar(total, "cliente", "clientes");

const descreverOrcamentos = (total: number): string => {
    return total === 0 ? "Nenhum orçamento" : contar(total, "orçamento", "orçamentos");
};

/** "3 orçamentos · R$ 9.120,00 fechado". */
export const descreverHistorico = ({ total_orcamentos, fechado_centavos }: ResumoCliente): string => {
    const orcamentos = descreverOrcamentos(total_orcamentos);

    return fechado_centavos > 0 ? `${orcamentos} · ${formatarCentavos(fechado_centavos)} fechado` : orcamentos;
};

/** Contato como a agenda do aparelho devolve: cada campo é uma lista. */
export type ContatoAgenda = { name?: string[]; tel?: string[]; email?: string[] };

/** Tira o código do país e o zero da operadora antes de aplicar a máscara. */
const converterTelefone = (telefone: string): string => {
    const digitos = extrairDigitos(telefone);
    const comCodigoPais = telefone.trim().startsWith("+55") || digitos.length > 11;
    const nacional = comCodigoPais ? digitos.replace(/^55/, "") : digitos;

    return aplicarMascaraTelefone(nacional.replace(/^0+/, ""));
};

/** Só os campos que o contato tem, no formato do formulário. */
export const converterContato = ({ name, tel, email }: ContatoAgenda): Partial<DadosCliente> => ({
    ...(name?.[0] && { nome: name[0].trim() }),
    ...(tel?.[0] && { telefone: converterTelefone(tel[0]) }),
    ...(email?.[0] && { email: email[0].trim() }),
});
