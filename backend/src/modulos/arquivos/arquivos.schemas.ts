import { z } from "zod";

export const esquemaParametrosArquivo = z.object({ "*": z.string().min(1) });

export const esquemaAssinaturaArquivo = z.object({
    expira_em: z.coerce.number().int(),
    assinatura: z.string(),
});
