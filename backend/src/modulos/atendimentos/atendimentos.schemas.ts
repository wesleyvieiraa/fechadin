import { z } from "zod";

export const esquemaParametrosAtendimento = z.object({ atendimento_id: z.uuid("Atendimento inválido.") });
