import type { Administrador, DadosAdministrador, DadosPerfilAcesso, PerfilAcesso } from "@fechadin/shared";
import type { DefaultValues } from "react-hook-form";

export const valoresPerfil = (perfil?: PerfilAcesso): DefaultValues<DadosPerfilAcesso> => ({
    nome: perfil?.nome ?? "",
    descricao: perfil?.descricao ?? "",
    permissoes: perfil?.permissoes ?? [],
});

export const valoresAdministrador = (administrador?: Administrador): DefaultValues<DadosAdministrador> => ({
    nome: administrador?.nome ?? "",
    email: administrador?.email ?? "",
    senha: "",
    perfil_id: administrador?.perfil.id ?? "",
    sobreposicoes: administrador?.sobreposicoes ?? {},
});

const contar = (quantidade: number, singular: string, plural: string) => {
    return `${quantidade} ${quantidade === 1 ? singular : plural}`;
};

export const descreverPerfil = ({ acesso_total, permissoes, quantidade_administradores }: PerfilAcesso): string => {
    const alcance = acesso_total ? "Todas as permissões" : contar(permissoes.length, "permissão", "permissões");

    return `${alcance} - ${contar(quantidade_administradores, "administrador", "administradores")}`;
};

export const descreverMudancas = ({ sobreposicoes }: Administrador): string => {
    const quantidade = Object.keys(sobreposicoes).length;

    return quantidade === 0 ? "" : contar(quantidade, "mudança só para esta conta", "mudanças só para esta conta");
};
