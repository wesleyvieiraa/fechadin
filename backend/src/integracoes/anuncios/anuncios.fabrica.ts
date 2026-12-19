import { env } from "../../config/env";
import type { CanalConversao } from "./anuncios";
import { canaisConversaoFalsos } from "./anuncios.falso";
import { canalGoogleAds } from "./google-ads.adapter";
import { canalMetaConversoes } from "./meta-conversoes.adapter";

/** Plataformas que recebem as conversões; fora dos testes, as sem credencial ficam de fora. */
export const canaisConversao: CanalConversao[] =
    env.NODE_ENV === "test" ? canaisConversaoFalsos : [canalMetaConversoes, canalGoogleAds];
