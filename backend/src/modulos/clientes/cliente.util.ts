import {
    type Cliente,
    type DadosCliente,
    extrairDigitos,
    type FiltrosClientes,
    type PaginaResultado,
    type ResumoCliente,
    STATUS_FECHADOS,
    StatusOrcamento,
} from "@fechadin/shared";
import { and, asc, count, desc, eq, inArray, or, type SQL, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import { clientes, orcamentos } from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";
import * as ClienteVinculoUtil from "./cliente-vinculo.util";

const CONTAGENS = {
    total_orcamentos: count(orcamentos.id).as("total_orcamentos"),
    fechado_centavos:
        sql<number>`coalesce(sum(${orcamentos.total_centavos}) filter (where ${inArray(orcamentos.status, STATUS_FECHADOS)}), 0)`
            .mapWith(Number)
            .as("fechado_centavos"),
};

/** Procura no telefone só quando o texto não tem letras. */
const contemTelefone = (busca: string): SQL | undefined => {
    return /\p{L}/u.test(busca) ? undefined : contemTexto(clientes.telefone, extrairDigitos(busca));
};

/** Página dos clientes da empresa em ordem alfabética. */
export const listar = async (
    empresaId: string,
    { busca, direcao, page, rows }: FiltrosClientes,
): Promise<PaginaResultado<ResumoCliente>> => {
    const ordenar = direcao === "asc" ? asc : desc;

    const consulta = db
        .select({
            id: clientes.id,
            nome: clientes.nome,
            telefone: clientes.telefone,
            ...CONTAGENS,
            total_alteracoes:
                sql<number>`count(*) filter (where ${eq(orcamentos.status, StatusOrcamento.ALTERACAO_SOLICITADA)})`
                    .mapWith(Number)
                    .as("total_alteracoes"),
        })
        .from(clientes)
        .leftJoin(orcamentos, eq(orcamentos.cliente_id, clientes.id))
        .where(and(eq(clientes.empresa_id, empresaId), or(contemTexto(clientes.nome, busca), contemTelefone(busca))))
        .groupBy(clientes.id)
        .orderBy(ordenar(sql`lower(unaccent(${clientes.nome}))`), ordenar(clientes.id))
        .$dynamic();

    return paginar(consulta, { page, rows });
};

/** Lança 404 quando o cliente não existe ou é de outra empresa. */
export const buscar = async (empresaId: string, clienteId: string): Promise<Cliente> => {
    const [cliente] = await db
        .select({
            id: clientes.id,
            nome: clientes.nome,
            telefone: clientes.telefone,
            email: clientes.email,
            documento: clientes.documento,
            endereco: clientes.endereco,
            criado_em: clientes.criado_em,
            ...CONTAGENS,
        })
        .from(clientes)
        .leftJoin(orcamentos, eq(orcamentos.cliente_id, clientes.id))
        .where(and(eq(clientes.id, clienteId), eq(clientes.empresa_id, empresaId)))
        .groupBy(clientes.id);

    if (!cliente) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }

    return { ...cliente, criado_em: cliente.criado_em.toISOString() };
};

/** Lança 422 quando o telefone ou o documento já é de outro cliente da empresa. */
const conferirRepetido = async (
    transacao: Transacao,
    empresaId: string,
    { telefone, documento }: DadosCliente,
    clienteId?: string,
) => {
    const donoTelefone = await ClienteVinculoUtil.buscarPorTelefone(transacao, empresaId, telefone);
    const donoDocumento = await ClienteVinculoUtil.buscarPorDocumento(transacao, empresaId, documento);

    if (donoTelefone && donoTelefone.id !== clienteId) {
        throw new ErroApi(422, `Este telefone já é de ${donoTelefone.nome}.`);
    }

    if (donoDocumento && donoDocumento.id !== clienteId) {
        throw new ErroApi(422, `Este CPF ou CNPJ já é de ${donoDocumento.nome}.`);
    }
};

const montarColunas = (dados: DadosCliente) => ({
    ...ClienteVinculoUtil.limparVazios(dados),
    endereco: dados.endereco || null,
});

/** Devolve o id do cliente novo. */
export const criar = async (transacao: Transacao, empresaId: string, dados: DadosCliente): Promise<string> => {
    await ClienteVinculoUtil.travarCadastro(transacao, empresaId);
    await conferirRepetido(transacao, empresaId, dados);

    const [cliente] = await transacao
        .insert(clientes)
        .values({ empresa_id: empresaId, ...montarColunas(dados) })
        .returning({ id: clientes.id });

    return cliente!.id;
};

/** Muda só o cadastro; o que já está escrito nos orçamentos continua igual. */
export const editar = async (transacao: Transacao, empresaId: string, clienteId: string, dados: DadosCliente) => {
    await ClienteVinculoUtil.travarCadastro(transacao, empresaId);
    await conferirRepetido(transacao, empresaId, dados, clienteId);

    const editados = await transacao
        .update(clientes)
        .set(montarColunas(dados))
        .where(and(eq(clientes.id, clienteId), eq(clientes.empresa_id, empresaId)))
        .returning({ id: clientes.id });

    if (editados.length === 0) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }
};

/** Apaga o cadastro; os orçamentos ficam, sem cliente ligado. */
export const excluir = async (empresaId: string, clienteId: string) => {
    const excluidos = await db
        .delete(clientes)
        .where(and(eq(clientes.id, clienteId), eq(clientes.empresa_id, empresaId)))
        .returning({ id: clientes.id });

    if (excluidos.length === 0) {
        throw new ErroApi(404, "Cliente não encontrado.");
    }
};
