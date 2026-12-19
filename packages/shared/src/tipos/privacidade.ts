import type { StatusOrcamento } from "../enums/status-orcamento";
import type { TipoPedidoTitular } from "../enums/tipo-pedido-titular";

/** Cadastro de cliente final que bate com o contato buscado. */
export type ClienteTitular = {
    id: string;
    nome: string;
    telefone: string | null;
    email: string | null;
};

/** Orçamento cuja versão atual traz o contato buscado no cliente. */
export type OrcamentoTitular = {
    id: string;
    numero: number;
    status: StatusOrcamento;
    cliente_nome: string;
    criado_em: string;
};

/** Empresa que guarda dados do contato buscado; é a controladora a quem o pedido é encaminhado. */
export type EmpresaTitular = {
    empresa_id: string;
    empresa_nome: string;
    /** E-mail do dono, para onde o pedido vai. */
    dono_email: string | null;
    clientes: ClienteTitular[];
    orcamentos: OrcamentoTitular[];
};

/** Resposta de `POST /admin/titulares/buscar`. */
export type ResultadoBuscaTitular = {
    empresas: EmpresaTitular[];
};

/** Linha da lista de `GET /admin/titulares/pedidos`. */
export type PedidoTitular = {
    id: string;
    tipo: TipoPedidoTitular;
    contato: string;
    observacao: string;
    /** `null` depois que a conta da empresa é excluída. */
    empresa_id: string | null;
    empresa_nome: string | null;
    administrador_nome: string | null;
    criado_em: string;
};
