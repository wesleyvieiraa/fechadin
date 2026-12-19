import { useQuery } from "@tanstack/react-query";

import * as PainelCrud from "../crud/painel.crud";

export const CHAVE_PAINEL = ["painel"] as const;

/** Atualiza pelo evento `painel.atualizado` do tempo real, não por intervalo. */
export const usePainel = () => useQuery({ queryKey: CHAVE_PAINEL, queryFn: PainelCrud.get });
