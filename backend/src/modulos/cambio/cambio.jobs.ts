import * as CambioUtil from "./cambio.util";

export const JOB_SINCRONIZAR_CAMBIO = "cambio.sincronizar";

export const processarSincronizarCambio = () => CambioUtil.sincronizar();
