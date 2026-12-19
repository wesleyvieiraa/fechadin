import { z } from "zod";

/** Campos comuns a toda listagem paginada; cada recurso estende com a ordenação e os filtros próprios. */
export const esquemaFiltrosListagem = z.object({
    busca: z.string().trim().max(100),
    page: z.number().int().min(1),
    rows: z.number().int().min(1).max(100),
    direcao: z.enum(["asc", "desc"]),
});
