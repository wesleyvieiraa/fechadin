import { z } from "zod";

export const esquemaParametrosOrcamento = z.object({ orcamento_id: z.uuid("Orçamento inválido.") });

export const esquemaParametrosPublicos = z.object({ token: z.string().max(100, "Link inválido.") });
