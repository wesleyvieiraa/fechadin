import type { PermissaoAdmin } from "../enums/permissao-admin";
import type { SobreposicoesPermissao } from "../permissoes-admin";

/** Administrador da sessão atual, devolvido por `GET /admin/sessao`. */
export type AdministradorLogado = {
    id: string;
    nome: string;
    email: string;
    perfil: Pick<PerfilAcesso, "id" | "nome" | "acesso_total">;
    /** O que ele pode fazer, já com as sobreposições. */
    permissoes: PermissaoAdmin[];
};

export type PerfilAcesso = {
    id: string;
    nome: string;
    descricao: string;
    /** Tem todas as permissões, inclusive as criadas depois, e não pode ser alterado. */
    acesso_total: boolean;
    permissoes: PermissaoAdmin[];
    quantidade_administradores: number;
};

export type Administrador = {
    id: string;
    nome: string;
    email: string;
    perfil: AdministradorLogado["perfil"];
    sobreposicoes: SobreposicoesPermissao;
    criado_em: string;
};

/** Dados para cadastrar o aplicativo autenticador; só aparecem uma vez. */
export type Segredo2fa = {
    segredo: string;
    /** Imagem em data URL. */
    qr_code: string;
};
