import type { ChaveFuncionalidade } from "../enums/funcionalidade";
import type { PapelUsuario } from "../enums/papel-usuario";
import type { DocumentoLegal } from "../enums/tipo-consentimento";
import type { StatusAssinatura } from "../enums/status-assinatura";

/** Administrador que abriu a sessão pelo "Entrar como cliente". */
export type SessaoSuporte = {
    administrador_id: string;
    administrador_nome: string;
    /** `true` recusa qualquer alteração com 403. */
    somente_leitura: boolean;
    termina_em: string;
};

/** Usuário da sessão atual da plataforma, devolvido por `GET /web/sessao`. */
export type UsuarioLogado = {
    id: string;
    empresa_id: string;
    nome: string;
    email: string;
    papel: PapelUsuario;
    empresa_nome: string;
    plano_nome: string;
    /** O que o plano libera para a empresa, com as exceções dela. */
    funcionalidades: ChaveFuncionalidade[];
    assinatura_status: StatusAssinatura;
    teste_termina_em: string | null;
    /** Bloqueada pelo suporte para orçamentos novos. */
    bloqueio_manual: boolean;
    /** `true` até a pessoa terminar o assistente inicial ou deixar para depois. */
    assistente_pendente: boolean;
    /** A senha foi gerada pelo sistema; nada pode ser alterado até a pessoa criar a dela. */
    senha_provisoria: boolean;
    /** Documentos com versão nova que o usuário ainda não aceitou; a plataforma só libera depois do aceite. */
    documentos_pendentes: DocumentoLegal[];
    /** Preenchido só na sessão aberta pelo admin; `null` no login do próprio usuário. */
    suporte: SessaoSuporte | null;
};

/** Resposta de `POST /admin/empresas/:empresa_id/entrar-como-cliente`: endereço que abre a sessão na plataforma. */
export type ConviteSuporte = {
    url: string;
};
