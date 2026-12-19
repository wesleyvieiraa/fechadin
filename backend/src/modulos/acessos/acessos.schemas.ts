import { z } from "zod";

export const esquemaParametrosPerfil = z.object({ perfil_id: z.uuid("Perfil de acesso inválido.") });

export const esquemaParametrosAdministrador = z.object({ administrador_id: z.uuid("Administrador inválido.") });
