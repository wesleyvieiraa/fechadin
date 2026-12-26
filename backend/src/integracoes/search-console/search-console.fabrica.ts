import { env } from "../../config/env";
import { provedorBuscaGoogle } from "./google.adapter";
import { provedorBuscaFalso } from "./search-console.falso";

/** Fora dos testes, sem as variáveis `SEARCH_CONSOLE_*` o adapter responde que não está configurado. */
export const provedorBusca = env.NODE_ENV === "test" ? provedorBuscaFalso : provedorBuscaGoogle;
