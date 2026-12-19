import { z } from "zod";

import { AREAS_AUDITORIA } from "../enums/auditoria";
import { esquemaFiltrosListagem } from "./listagem";

/** Lista da auditoria; a busca procura no administrador, no registro afetado e no IP. */
export const esquemaFiltrosAuditorias = esquemaFiltrosListagem.extend({
    area: z.enum(AREAS_AUDITORIA),
    ordenar_por: z.enum(["criado_em"]),
});

export type FiltrosAuditorias = z.infer<typeof esquemaFiltrosAuditorias>;
