import type { UsuarioLogado } from "@fechadin/shared";

import { definirEmpresaMonitorada } from "../utils/monitoramento";
import { queryClient } from "./queryClient";

export const CHAVE_SESSAO = ["sessao"] as const;

/** Troca o usuário da sessão e descarta os dados que o usuário anterior tinha carregado. */
export const definirSessao = (usuario: UsuarioLogado | null) => {
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== CHAVE_SESSAO[0] });
    queryClient.setQueryData(CHAVE_SESSAO, usuario);
    definirEmpresaMonitorada(usuario?.empresa_id ?? null);
};
