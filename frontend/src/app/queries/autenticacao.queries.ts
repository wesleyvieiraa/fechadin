import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import * as AutenticacaoCrud from "../crud/autenticacao.crud";
import { definirEmpresaMonitorada } from "../utils/monitoramento";
import { CHAVE_SESSAO, definirSessao } from "./sessao";

const buscarSessao = async () => {
    try {
        const usuario = await AutenticacaoCrud.getSessao();

        definirEmpresaMonitorada(usuario.empresa_id);

        return usuario;
    } catch (erro) {
        if (isAxiosError(erro) && erro.response?.status === 401) {
            definirEmpresaMonitorada(null);

            return null;
        }

        throw erro;
    }
};

/** Usuário da sessão; `null` quando ninguém está logado. */
export const useUsuarioLogado = () => {
    return useQuery({ queryKey: CHAVE_SESSAO, queryFn: buscarSessao });
};

export const useLogin = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.login, onSuccess: definirSessao });
};

export const usePedirCodigoLogin = () => useMutation({ mutationFn: AutenticacaoCrud.pedirCodigoLogin });

export const useLoginWhatsapp = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.loginWhatsapp, onSuccess: definirSessao });
};

export const usePedirCodigoSenha = () => useMutation({ mutationFn: AutenticacaoCrud.pedirCodigoSenha });

export const useConferirCodigoSenha = () => useMutation({ mutationFn: AutenticacaoCrud.conferirCodigoSenha });

export const useRedefinirSenha = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.redefinirSenha, onSuccess: definirSessao });
};

export const useTrocarSenhaProvisoria = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.trocarSenhaProvisoria, onSuccess: definirSessao });
};

export const useEntrarComoSuporte = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.entrarComoSuporte, onSuccess: definirSessao });
};

export const useLogout = () => {
    return useMutation({ mutationFn: AutenticacaoCrud.logout, onSuccess: () => definirSessao(null) });
};
