import { z } from "zod";

export const esquemaParametrosEmpresa = z.object({ empresa_id: z.uuid("Cliente inválido.") });

export const esquemaParametrosFatura = esquemaParametrosEmpresa.extend({ fatura_id: z.uuid("Fatura inválida.") });

export const esquemaArquivoLogo = z.instanceof(Buffer, { error: "Escolha a imagem do logo." });
