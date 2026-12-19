import { z } from "zod";

import { esquemaContatoEmpresa, esquemaMarcaEmpresa } from "./dados-empresa";
import { esquemaFiltrosListagem } from "./listagem";

/** Como o cliente aparece no orçamento; os campos opcionais ficam vazios quando não informados. */
export const esquemaClienteOrcamento = z.object({
    nome: z.string().trim().min(1, "Informe o nome do cliente.").max(120, "Use até 120 caracteres no nome."),
    telefone: z.union([z.literal(""), esquemaContatoEmpresa.shape.telefone]),
    email: esquemaContatoEmpresa.shape.email,
    documento: esquemaMarcaEmpresa.shape.documento,
});

export type DadosClienteOrcamento = z.infer<typeof esquemaClienteOrcamento>;

export const esquemaCliente = esquemaClienteOrcamento.extend({
    endereco: z.string().trim().max(200, "Use até 200 caracteres."),
});

export type DadosCliente = z.infer<typeof esquemaCliente>;

/** A busca vale para o nome e o telefone. */
export const esquemaFiltrosClientes = esquemaFiltrosListagem;

export type FiltrosClientes = z.infer<typeof esquemaFiltrosClientes>;
