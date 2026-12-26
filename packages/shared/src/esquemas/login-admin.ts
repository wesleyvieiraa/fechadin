import { z } from "zod";

export const esquemaLoginAdmin = z.object({
    email: z.email("Informe um e-mail válido."),
    senha: z.string().min(1, "Informe a senha."),
});

export type DadosLoginAdmin = z.infer<typeof esquemaLoginAdmin>;

/** Por quanto tempo o navegador marcado como confiável entra só com e-mail e senha. */
export const DIAS_NAVEGADOR_CONFIAVEL = 30;

/** Segunda etapa do login, depois de e-mail e senha conferidos. */
export const esquemaCodigoAdmin = z.object({
    codigo_2fa: z.string().regex(/^\d{6}$/, "Informe os 6 dígitos do aplicativo autenticador."),
    confiar_navegador: z.boolean(),
});

export type DadosCodigoAdmin = z.infer<typeof esquemaCodigoAdmin>;
