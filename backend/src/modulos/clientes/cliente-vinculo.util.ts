import type { ConteudoOrcamento, DadosClienteOrcamento } from "@fechadin/shared";
import { and, desc, eq, sql } from "drizzle-orm";

import type { Transacao } from "../../db/conexao";
import { clientes, empresas } from "../../db/schema";

type ClienteConteudo = ConteudoOrcamento["cliente"];
type Cliente = typeof clientes.$inferSelect;

/** Faz os cadastros da empresa esperarem uns pelos outros até o fim da transação. */
export const travarCadastro = async (transacao: Transacao, empresaId: string) => {
    await transacao.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).for("update");
};

const buscarPor = async (
    transacao: Transacao,
    empresaId: string,
    campo: "id" | "telefone" | "documento",
    valor: string | null | undefined,
): Promise<Cliente | undefined> => {
    if (!valor) {
        return undefined;
    }

    const [cliente] = await transacao
        .select()
        .from(clientes)
        .where(and(eq(clientes.empresa_id, empresaId), eq(clientes[campo], valor)));

    return cliente;
};

export const buscarPorTelefone = (transacao: Transacao, empresaId: string, telefone: string | null) => {
    return buscarPor(transacao, empresaId, "telefone", telefone);
};

export const buscarPorDocumento = (transacao: Transacao, empresaId: string, documento: string | null) => {
    return buscarPor(transacao, empresaId, "documento", documento);
};

const buscarPorContato = async (transacao: Transacao, empresaId: string, { telefone, documento }: ClienteConteudo) => {
    return (
        (await buscarPorTelefone(transacao, empresaId, telefone)) ??
        (await buscarPorDocumento(transacao, empresaId, documento))
    );
};

/** Ignora maiúsculas, acentos e espaços repetidos; com nomes repetidos, devolve o cadastro mais novo. */
const buscarPorNome = async (transacao: Transacao, empresaId: string, nome: string): Promise<Cliente | undefined> => {
    const normalizar = (valor: unknown) => sql`lower(unaccent(regexp_replace(${valor}, '\\s+', ' ', 'g')))`;

    const [cliente] = await transacao
        .select()
        .from(clientes)
        .where(and(eq(clientes.empresa_id, empresaId), sql`${normalizar(clientes.nome)} = ${normalizar(nome)}`))
        .orderBy(desc(clientes.criado_em))
        .limit(1);

    return cliente;
};

/** Preenche só o que falta no cadastro, sem tomar o telefone nem o documento de outro cliente. */
const completar = async (transacao: Transacao, cliente: Cliente, dados: ClienteConteudo): Promise<string> => {
    const { empresa_id } = cliente;
    const telefoneLivre = !(await buscarPorTelefone(transacao, empresa_id, dados.telefone));
    const documentoLivre = !(await buscarPorDocumento(transacao, empresa_id, dados.documento));

    const faltantes = {
        ...(!cliente.telefone && dados.telefone && telefoneLivre && { telefone: dados.telefone }),
        ...(!cliente.documento && dados.documento && documentoLivre && { documento: dados.documento }),
        ...(!cliente.email && dados.email && { email: dados.email }),
    };

    if (Object.keys(faltantes).length > 0) {
        await transacao.update(clientes).set(faltantes).where(eq(clientes.id, cliente.id));
    }

    return cliente.id;
};

const inserir = async (transacao: Transacao, empresaId: string, dados: ClienteConteudo): Promise<string> => {
    const [cliente] = await transacao
        .insert(clientes)
        .values({ empresa_id: empresaId, ...dados })
        .returning({ id: clientes.id });

    return cliente!.id;
};

/**
 * Id do cliente a que os dados do orçamento pertencem, cadastrado na hora quando não existe. Procura pelo
 * telefone, depois pelo documento e, sem nenhum dos dois, pelo nome.
 */
export const vincular = async (transacao: Transacao, empresaId: string, dados: ClienteConteudo): Promise<string> => {
    await travarCadastro(transacao, empresaId);

    const semContato = !dados.telefone && !dados.documento;
    const cliente = semContato
        ? await buscarPorNome(transacao, empresaId, dados.nome)
        : await buscarPorContato(transacao, empresaId, dados);

    return cliente ? completar(transacao, cliente, dados) : inserir(transacao, empresaId, dados);
};

const CAMPOS_COMPARADOS = ["nome", "telefone", "email", "documento"] as const;

/**
 * Cliente da versão nova. Com os dados iguais aos da anterior, devolve o mesmo vínculo, inclusive `null`;
 * com o mesmo nome e um contato que não é de outro cadastro, completa o cliente atual.
 */
export const vincularEdicao = async (
    transacao: Transacao,
    empresaId: string,
    { cliente_id, anterior, dados }: { cliente_id: string | null; anterior: ClienteConteudo; dados: ClienteConteudo },
): Promise<string | null> => {
    if (CAMPOS_COMPARADOS.every((campo) => anterior[campo] === dados[campo])) {
        return cliente_id;
    }

    await travarCadastro(transacao, empresaId);

    const atual = await buscarPor(transacao, empresaId, "id", cliente_id);
    const dono = await buscarPorContato(transacao, empresaId, dados);

    return atual && !dono && anterior.nome === dados.nome
        ? completar(transacao, atual, dados)
        : vincular(transacao, empresaId, dados);
};

/** Campos vazios do formulário viram `null`. */
export const limparVazios = ({ nome, telefone, email, documento }: DadosClienteOrcamento): ClienteConteudo => ({
    nome,
    telefone: telefone || null,
    email: email || null,
    documento: documento || null,
});
