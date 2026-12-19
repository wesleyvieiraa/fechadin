import type { AdministradorLogado } from "@fechadin/shared";

import { queryClient } from "./queryClient";

export const CHAVE_SESSAO = ["sessao"] as const;

/** Troca o usuário da sessão e descarta os dados que o usuário anterior tinha carregado. */
export const definirSessao = (usuario: AdministradorLogado | null) => {
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== CHAVE_SESSAO[0] });
    queryClient.setQueryData(CHAVE_SESSAO, usuario);
};
