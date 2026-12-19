import { z } from "zod";

export const esquemaParametrosPlano = z.object({ plano_id: z.uuid("Plano inválido.") });
