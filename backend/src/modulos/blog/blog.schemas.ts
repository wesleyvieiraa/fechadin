import { z } from "zod";

export const esquemaParametrosPost = z.object({ post_id: z.uuid("Post inválido.") });

export const esquemaParametrosTema = z.object({ tema_id: z.uuid("Tema inválido.") });

export const esquemaParametrosSugestao = z.object({ sugestao_id: z.uuid("Sugestão inválida.") });
