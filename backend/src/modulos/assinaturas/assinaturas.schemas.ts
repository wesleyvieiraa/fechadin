import { z } from "zod";

export const esquemaParametrosFatura = z.object({ fatura_id: z.uuid("Fatura inválida.") });
