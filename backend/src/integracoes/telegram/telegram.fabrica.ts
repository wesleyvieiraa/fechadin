import { env } from "../../config/env";
import { provedorTelegramBot } from "./telegram.adapter";
import { provedorTelegramFalso } from "./telegram.falso";

/** Fora dos testes, sem `TELEGRAM_BOT_TOKEN` o adapter responde que o bot não está configurado. */
export const provedorTelegram = env.NODE_ENV === "test" ? provedorTelegramFalso : provedorTelegramBot;
