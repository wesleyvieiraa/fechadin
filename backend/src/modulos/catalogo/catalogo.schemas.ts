import { z } from "zod";

export const esquemaParametrosCatalogo = z.object({ catalogo_item_id: z.uuid("Item inválido.") });

export const esquemaArquivoTabela = z
    .instanceof(Buffer, { error: "Escolha a foto ou a planilha." })
    .refine((arquivo) => arquivo.length > 0, "Esse arquivo está vazio.");
