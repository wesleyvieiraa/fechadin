import { z } from "zod";

export const esquemaParametrosCliente = z.object({ cliente_id: z.uuid("Cliente inválido.") });
