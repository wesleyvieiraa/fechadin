import { env } from "../../config/env";
import { provedorBcb } from "./bcb.adapter";
import type { ProvedorCambio } from "./cambio";
import { provedorCambioFalso } from "./cambio.falso";

export const provedorCambio: ProvedorCambio = env.NODE_ENV === "test" ? provedorCambioFalso : provedorBcb;
