import * as AlertaGastoIaUtil from "./alerta-gasto-ia.util";

export const JOB_VERIFICAR_GASTOS_IA = "ia.verificar_gastos";

export const processarVerificarGastosIa = async () => {
    await AlertaGastoIaUtil.verificar();
};
