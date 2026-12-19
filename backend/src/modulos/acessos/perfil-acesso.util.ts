import {
    type AdministradorLogado,
    aplicarSobreposicoes,
    type DadosPerfilAcesso,
    type PerfilAcesso,
    type PermissaoAdmin,
    type SobreposicoesPermissao,
    TODAS_PERMISSOES,
} from "@fechadin/shared";
import { asc, count, desc, eq, sql } from "drizzle-orm";

import { type Db, db, type Transacao } from "../../db/conexao";
import { administradores, perfisAcesso } from "../../db/schema";
import { ErroApi } from "../../utils/erros";

type PerfilGravado = Pick<typeof perfisAcesso.$inferSelect, "acesso_total" | "permissoes">;

/** Permissões do perfil; chave que saiu do catálogo é ignorada. */
const listarPermissoes = ({ acesso_total, permissoes }: PerfilGravado): PermissaoAdmin[] => {
    return TODAS_PERMISSOES.filter((permissao) => acesso_total || permissoes.includes(permissao));
};

/** O que o administrador pode fazer, com as sobreposições dele por cima do perfil. */
export const calcularPermissoes = (perfil: PerfilGravado, sobreposicoes: SobreposicoesPermissao) => {
    return aplicarSobreposicoes(listarPermissoes(perfil), sobreposicoes);
};

/** Lança 403 quando `permissoes` tem algo que quem está pedindo não tem: ninguém dá mais acesso do que o seu. */
export const garantirAlcance = ({ permissoes: proprias }: AdministradorLogado, permissoes: PermissaoAdmin[]) => {
    if (permissoes.some((permissao) => !proprias.includes(permissao))) {
        throw new ErroApi(403, "Esse acesso tem permissões que você não tem. Peça a alguém com acesso total.");
    }
};

const montarConsulta = (transacao: Db | Transacao) => {
    return transacao
        .select({
            id: perfisAcesso.id,
            nome: perfisAcesso.nome,
            descricao: perfisAcesso.descricao,
            acesso_total: perfisAcesso.acesso_total,
            permissoes: perfisAcesso.permissoes,
            quantidade_administradores: count(administradores.id),
        })
        .from(perfisAcesso)
        .leftJoin(administradores, eq(administradores.perfil_id, perfisAcesso.id))
        .groupBy(perfisAcesso.id);
};

/** Todos os perfis, o de acesso total primeiro. */
export const listar = async (): Promise<PerfilAcesso[]> => {
    const perfis = await montarConsulta(db).orderBy(
        desc(perfisAcesso.acesso_total),
        asc(sql`lower(${perfisAcesso.nome})`),
    );

    return perfis.map((perfil) => ({ ...perfil, permissoes: listarPermissoes(perfil) }));
};

/** Lança 404 quando o perfil não existe. */
export const buscar = async (transacao: Db | Transacao, perfilId: string): Promise<PerfilAcesso> => {
    const [perfil] = await montarConsulta(transacao).where(eq(perfisAcesso.id, perfilId));

    if (!perfil) {
        throw new ErroApi(404, "Perfil de acesso não encontrado.");
    }

    return { ...perfil, permissoes: listarPermissoes(perfil) };
};

/** Campos que interessam à auditoria. */
export const resumir = ({ nome, descricao, permissoes }: PerfilAcesso) => ({ nome, descricao, permissoes });

const garantirNomeLivre = async (transacao: Transacao, nome: string, perfilId?: string) => {
    const [existente] = await transacao
        .select({ id: perfisAcesso.id })
        .from(perfisAcesso)
        .where(sql`lower(${perfisAcesso.nome}) = lower(${nome})`);

    if (existente && existente.id !== perfilId) {
        throw new ErroApi(422, "Já existe um perfil com esse nome.");
    }
};

const garantirAlteravel = (perfil: PerfilAcesso, autor: AdministradorLogado) => {
    if (perfil.acesso_total) {
        throw new ErroApi(422, "Esse perfil tem acesso total e não pode ser alterado nem excluído.");
    }

    garantirAlcance(autor, perfil.permissoes);
};

export const criar = async (transacao: Transacao, autor: AdministradorLogado, dados: DadosPerfilAcesso) => {
    garantirAlcance(autor, dados.permissoes);
    await garantirNomeLivre(transacao, dados.nome);

    const [criado] = await transacao.insert(perfisAcesso).values(dados).returning({ id: perfisAcesso.id });

    return buscar(transacao, criado!.id);
};

/** Vale na hora para quem está no perfil; ninguém muda o próprio. */
export const editar = async (
    transacao: Transacao,
    autor: AdministradorLogado,
    perfilId: string,
    dados: DadosPerfilAcesso,
) => {
    const antes = await buscar(transacao, perfilId);

    garantirAlteravel(antes, autor);
    garantirAlcance(autor, dados.permissoes);

    if (autor.perfil.id === perfilId) {
        throw new ErroApi(422, "Você não pode alterar o seu próprio perfil de acesso.");
    }

    await garantirNomeLivre(transacao, dados.nome, perfilId);
    await transacao.update(perfisAcesso).set(dados).where(eq(perfisAcesso.id, perfilId));

    return { antes, depois: await buscar(transacao, perfilId) };
};

export const excluir = async (transacao: Transacao, autor: AdministradorLogado, perfilId: string) => {
    const perfil = await buscar(transacao, perfilId);

    garantirAlteravel(perfil, autor);

    if (perfil.quantidade_administradores > 0) {
        throw new ErroApi(422, "Há administradores nesse perfil. Mude o perfil deles antes de excluir.");
    }

    await transacao.delete(perfisAcesso).where(eq(perfisAcesso.id, perfilId));

    return perfil;
};
