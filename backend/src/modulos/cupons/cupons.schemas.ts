import { z } from "zod";

export const esquemaParametrosCupom = z.object({ cupom_id: z.uuid("Cupom inválido.") });
