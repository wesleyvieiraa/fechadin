import type { PermissaoAdmin } from "@fechadin/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import * as AutenticacaoCrud from "../crud/autenticacao.crud";
import { alertaErroApi } from "../utils/alerts";
import { CHAVE_SESSAO, definirSessao } from "./sessao";

const buscarSessao = async () => {
    try {
        return await AutenticacaoCrud.getSessao();
    } catch (erro) {
        if (isAxiosError(erro) && erro.response?.status === 401) {
            return null;
        }

        throw erro;
    }
};

/** Administrador da sessão; `null` quando ninguém está logado. */
export const useUsuarioLogado = () => {
    return useQuery({ queryKey: CHAVE_SESSAO, queryFn: buscarSessao });
};

/** Função que diz se o administrador da sessão tem a permissão. */
export const usePode = () => {
    const { data: usuario } = useUsuarioLogado();

    return (permissao: PermissaoAdmin) => usuario?.permissoes.includes(permissao) ?? false;
};

export const useLogin = () => {
    return useMutation({
        mutationFn: AutenticacaoCrud.login,
        onSuccess: (usuario) => {
            if (usuario) {
                definirSessao(usuario);
            }
        },
    });
};

export const useConfirmarCodigo = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.confirmarCodigo, onSuccess: definirSessao });
};

export const useLogout = () => {
    return useMutation({
        mutationFn: AutenticacaoCrud.logout,
        onSuccess: () => definirSessao(null),
        onError: alertaErroApi,
    });
};
