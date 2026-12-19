import { env } from "../../config/env";
import { criarCanalEvolution } from "./evolution.adapter";
import { criarCanalMeta } from "./meta.adapter";
import type { CanalMensagem } from "./whatsapp";
import { canalFalso } from "./whatsapp.falso";

const CANAIS: Record<typeof env.WHATSAPP_PROVEDOR, () => CanalMensagem> = {
    simulado: () => canalFalso,
    evolution: () => criarCanalEvolution({ url: env.EVOLUTION_URL, token: env.EVOLUTION_TOKEN }),
    meta: () =>
        criarCanalMeta({
            token: env.META_TOKEN,
            numero_id: env.META_NUMERO_ID,
            app_secret: env.META_APP_SECRET,
            verify_token: env.META_VERIFY_TOKEN,
        }),
};

export const canalMensagem = CANAIS[env.WHATSAPP_PROVEDOR]();
