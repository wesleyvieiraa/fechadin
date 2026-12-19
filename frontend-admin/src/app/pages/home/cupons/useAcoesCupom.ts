import type { Cupom } from "@fechadin/shared";

import { useAtivarCupom, useExcluirCupom } from "../../../queries/cupom.queries";
import { alertaSucesso, confirmar } from "../../../utils/alerts";

/** Ativar, desativar e excluir com a confirmação de cada um. */
export const useAcoesCupom = () => {
    const ativarCupom = useAtivarCupom();
    const excluirCupom = useExcluirCupom();

    const alternarAtivo = async (cupom: Cupom) => {
        const ativar = !cupom.ativo;
        const confirmado = await confirmar({
            titulo: `${ativar ? "Ativar" : "Desativar"} ${cupom.codigo}?`,
            mensagem: ativar
                ? "O cupom volta a aceitar novos usos, dentro do prazo e do limite."
                : "Ninguém mais consegue usar este cupom. Quem já usou continua com o desconto.",
            textoConfirmar: ativar ? "Ativar" : "Desativar",
        });

        if (confirmado) {
            ativarCupom.mutate({ cupomId: cupom.id, ativar });
        }
    };

    const excluir = async (cupom: Cupom, aoExcluir?: () => void) => {
        const confirmado = await confirmar({
            titulo: `Excluir ${cupom.codigo}?`,
            mensagem: "O cupom some de vez. Isso não pode ser desfeito.",
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            excluirCupom.mutate(cupom.id, {
                onSuccess: () => {
                    alertaSucesso("Cupom excluído.");
                    aoExcluir?.();
                },
            });
        }
    };

    return { alternarAtivo, excluir, ocupado: ativarCupom.isPending || excluirCupom.isPending };
};
