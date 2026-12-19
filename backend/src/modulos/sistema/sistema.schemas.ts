import { NOMES_FILA } from "@fechadin/shared";
import { z } from "zod";

export const esquemaParametrosJob = z.object({
    fila: z.enum(NOMES_FILA),
    job_id: z.string().min(1).max(200),
});

export const esquemaParametrosEventoWebhook = z.object({
    evento_webhook_id: z.uuid(),
});
