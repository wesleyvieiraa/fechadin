import type { ProvedorCambio } from "./cambio";

export const provedorCambioFalso: ProvedorCambio = {
    buscarDolar: async () => ({ dia: "2026-12-15", venda: 5.7868 }),
};
