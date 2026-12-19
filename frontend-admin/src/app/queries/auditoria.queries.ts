import type { FiltrosAuditorias } from "@fechadin/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import * as AuditoriaCrud from "../crud/auditoria.crud";

export const chavesAuditoria = {
    lista: (filtros: FiltrosAuditorias) => ["auditorias", filtros] as const,
};

export const useListaAuditorias = (filtros: FiltrosAuditorias) => {
    return useQuery({
        queryKey: chavesAuditoria.lista(filtros),
        queryFn: () => AuditoriaCrud.listAuditorias(filtros),
        placeholderData: keepPreviousData,
    });
};
