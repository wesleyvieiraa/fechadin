import { z } from "zod";

export const esquemaParametrosCep = z.object({ cep: z.string().regex(/^\d{8}$/, "Informe os 8 dígitos do CEP.") });
