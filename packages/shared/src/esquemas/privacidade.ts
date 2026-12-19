import { z } from "zod";

import { TipoPedidoTitular } from "../enums/tipo-pedido-titular";
import { extrairDigitos } from "../telefone";
import { esquemaFiltrosListagem } from "./listagem";

/** Modal que pede o aceite da versão nova dos documentos. */
export const esquemaAceiteDocumentos = z.object({
    aceite: z.literal(true, "Marque que leu e aceita os documentos para continuar."),
});

export type DadosAceiteDocumentos = z.infer<typeof esquemaAceiteDocumentos>;

const ehEmailOuTelefone = (contato: string) => {
    const tamanhoDigitos = extrairDigitos(contato).length;

    return contato.includes("@")
        ? z.email().safeParse(contato).success
        : tamanhoDigitos >= 10 && tamanhoDigitos <= 13 && /^[\d\s()+-]+$/.test(contato);
};

const esquemaContato = z
    .string()
    .trim()
    .min(1, "Informe o telefone ou o e-mail.")
    .max(254, "Informe um telefone ou e-mail válido.")
    .refine(ehEmailOuTelefone, "Informe um telefone com DDD ou um e-mail válido.");

/** Busca do admin pelos dados de um cliente final. */
export const esquemaBuscaTitular = z.object({ contato: esquemaContato });

export type DadosBuscaTitular = z.infer<typeof esquemaBuscaTitular>;

/** Encaminhamento do pedido do cliente final à empresa responsável. */
export const esquemaPedidoTitular = z.object({
    empresa_id: z.uuid("Escolha a empresa."),
    contato: esquemaContato,
    tipo: z.enum(TipoPedidoTitular, "Escolha o tipo do pedido."),
    observacao: z.string().trim().max(2000, "Use até 2.000 caracteres na observação."),
});

export type DadosPedidoTitular = z.infer<typeof esquemaPedidoTitular>;

/** Lista dos pedidos encaminhados; a busca procura no contato, na empresa e no administrador. */
export const esquemaFiltrosPedidosTitular = esquemaFiltrosListagem.extend({
    ordenar_por: z.enum(["criado_em"]),
});

export type FiltrosPedidosTitular = z.infer<typeof esquemaFiltrosPedidosTitular>;
