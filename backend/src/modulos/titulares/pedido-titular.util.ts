import {
    type EmpresaTitular,
    extrairDigitos,
    type FiltrosPedidosTitular,
    type DadosPedidoTitular,
    PapelUsuario,
    type PedidoTitular,
    type ResultadoBuscaTitular,
} from "@fechadin/shared";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";

import { db, type Transacao } from "../../db/conexao";
import {
    administradores,
    clientes,
    empresas,
    orcamentos,
    orcamentoVersoes,
    pedidosTitular,
    usuarios,
} from "../../db/schema";
import { ErroApi } from "../../utils/erros";
import { contemTexto, paginar } from "../../utils/paginacao";

const LIMITE_RESULTADOS = 200;
const CODIGO_BRASIL = "55";

const COLUNAS_ORDENACAO = { criado_em: pedidosTitular.criado_em };

type Contato = { email: string } | { telefone: string };

/** E-mail em minúsculas ou telefone nacional só com dígitos, como os cadastros guardam. */
export const normalizarContato = (contato: string): Contato => {
    if (contato.includes("@")) {
        return { email: contato.trim().toLowerCase() };
    }

    const digitos = extrairDigitos(contato);
    const ehInternacional = digitos.length >= 12 && digitos.startsWith(CODIGO_BRASIL);

    return { telefone: ehInternacional ? digitos.slice(CODIGO_BRASIL.length) : digitos };
};

const condicaoCliente = (contato: Contato) => {
    return "email" in contato
        ? eq(sql`lower(${clientes.email})`, contato.email)
        : eq(clientes.telefone, contato.telefone);
};

/** Busca no JSON das versões, porque o orçamento guarda o cliente mesmo depois de o cadastro ser excluído. */
const condicaoVersao = (contato: Contato) => {
    return "email" in contato
        ? sql`lower(${orcamentoVersoes.conteudo}->'cliente'->>'email') = ${contato.email}`
        : sql`regexp_replace(${orcamentoVersoes.conteudo}->'cliente'->>'telefone', '\\D', '', 'g') = ${contato.telefone}`;
};

/**
 * Cadastros de cliente e orçamentos de todas as empresas com o telefone ou o e-mail informado, agrupados pela
 * empresa responsável, que é a destinatária do pedido.
 */
export const buscar = async (contatoInformado: string): Promise<ResultadoBuscaTitular> => {
    const contato = normalizarContato(contatoInformado);

    const cadastros = await db
        .select({
            empresa_id: clientes.empresa_id,
            id: clientes.id,
            nome: clientes.nome,
            telefone: clientes.telefone,
            email: clientes.email,
        })
        .from(clientes)
        .where(condicaoCliente(contato))
        .orderBy(asc(clientes.nome))
        .limit(LIMITE_RESULTADOS);
    const versoes = await db
        .selectDistinctOn([orcamentos.id], {
            empresa_id: orcamentos.empresa_id,
            id: orcamentos.id,
            numero: orcamentos.numero,
            status: orcamentos.status,
            cliente_nome: sql<string>`${orcamentoVersoes.conteudo}->'cliente'->>'nome'`,
            criado_em: orcamentos.criado_em,
        })
        .from(orcamentoVersoes)
        .innerJoin(orcamentos, eq(orcamentos.id, orcamentoVersoes.orcamento_id))
        .where(condicaoVersao(contato))
        .orderBy(asc(orcamentos.id), desc(orcamentoVersoes.numero))
        .limit(LIMITE_RESULTADOS);

    const empresaIds = [...new Set([...cadastros, ...versoes].map(({ empresa_id }) => empresa_id))];

    if (empresaIds.length === 0) {
        return { empresas: [] };
    }

    const responsaveis = await db
        .select({ id: empresas.id, nome: empresas.nome, dono_email: usuarios.email })
        .from(empresas)
        .leftJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .where(inArray(empresas.id, empresaIds))
        .orderBy(asc(empresas.nome));

    const lista: EmpresaTitular[] = responsaveis.map((empresa) => ({
        empresa_id: empresa.id,
        empresa_nome: empresa.nome,
        dono_email: empresa.dono_email,
        clientes: cadastros
            .filter(({ empresa_id }) => empresa_id === empresa.id)
            .map(({ empresa_id: _, ...cliente }) => cliente),
        orcamentos: versoes
            .filter(({ empresa_id }) => empresa_id === empresa.id)
            .sort((primeiro, segundo) => primeiro.numero - segundo.numero)
            .map(({ empresa_id: _, criado_em, ...orcamento }) => ({
                ...orcamento,
                criado_em: criado_em.toISOString(),
            })),
    }));

    return { empresas: lista };
};

/** Grava o pedido; lança 422 quando a empresa escolhida não guarda nada do contato informado. */
export const registrar = async (transacao: Transacao, dados: DadosPedidoTitular, administradorId: string) => {
    const { empresas: encontradas } = await buscar(dados.contato);

    if (!encontradas.some(({ empresa_id }) => empresa_id === dados.empresa_id)) {
        throw new ErroApi(422, "Essa empresa não tem dados desse contato. Busque de novo e escolha uma da lista.");
    }

    const [pedido] = await transacao
        .insert(pedidosTitular)
        .values({ ...dados, administrador_id: administradorId })
        .returning();

    return pedido!;
};

export const listar = async ({ busca, page, rows, ordenar_por, direcao }: FiltrosPedidosTitular) => {
    const ordem = direcao === "asc" ? asc : desc;
    const consulta = db
        .select({
            id: pedidosTitular.id,
            tipo: pedidosTitular.tipo,
            contato: pedidosTitular.contato,
            observacao: pedidosTitular.observacao,
            empresa_id: pedidosTitular.empresa_id,
            empresa_nome: empresas.nome,
            administrador_nome: administradores.nome,
            criado_em: pedidosTitular.criado_em,
        })
        .from(pedidosTitular)
        .leftJoin(empresas, eq(empresas.id, pedidosTitular.empresa_id))
        .leftJoin(administradores, eq(administradores.id, pedidosTitular.administrador_id))
        .where(
            or(
                contemTexto(pedidosTitular.contato, busca),
                contemTexto(empresas.nome, busca),
                contemTexto(administradores.nome, busca),
            ),
        )
        .orderBy(ordem(COLUNAS_ORDENACAO[ordenar_por]), ordem(pedidosTitular.id))
        .$dynamic();

    const pagina = await paginar(consulta, { page, rows });

    return {
        ...pagina,
        data: pagina.data.map((pedido): PedidoTitular => ({ ...pedido, criado_em: pedido.criado_em.toISOString() })),
    };
};

/** Dados do e-mail ao dono; `null` quando a conta foi excluída antes do envio. */
export const buscarEncaminhamento = async (pedidoId: string) => {
    const [pedido] = await db
        .select({
            tipo: pedidosTitular.tipo,
            contato: pedidosTitular.contato,
            observacao: pedidosTitular.observacao,
            empresa_nome: empresas.nome,
            dono_email: usuarios.email,
        })
        .from(pedidosTitular)
        .innerJoin(empresas, eq(empresas.id, pedidosTitular.empresa_id))
        .innerJoin(usuarios, and(eq(usuarios.empresa_id, empresas.id), eq(usuarios.papel, PapelUsuario.DONO)))
        .where(eq(pedidosTitular.id, pedidoId));

    return pedido ?? null;
};
