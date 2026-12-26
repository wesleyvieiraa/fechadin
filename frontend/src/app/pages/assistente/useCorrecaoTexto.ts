import type { CampoCorrigido, DadosCondicoesEmpresa } from "@fechadin/shared";
import { useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import { useCorrigirTexto } from "../../queries/empresa.queries";
import * as RascunhoUtil from "../../utils/rascunho";

/** Revisa o campo quando o usuário sai dele; depois de um "Reverter", o campo não é mais revisado. */
export const useCorrecaoTexto = (
    formulario: UseFormReturn<DadosCondicoesEmpresa>,
    campo: CampoCorrigido,
    usuarioId: string,
) => {
    const { mutateAsync, isPending } = useCorrigirTexto();
    const [original, setOriginal] = useState<string | null>(null);
    const ultimoRevisado = useRef<string | null>(null);
    const emAndamento = useRef<Promise<boolean> | null>(null);

    const lerTexto = () => (formulario.getValues(campo) ?? "").trim();

    /** Devolve se o texto do campo foi trocado. Uma resposta que chega depois de nova digitação é descartada. */
    const pedirRevisao = async (texto: string): Promise<boolean> => {
        const revisado = await mutateAsync({ campo, texto }).then(
            (resposta) => resposta.texto,
            () => texto,
        );

        if (revisado === texto || lerTexto() !== texto) {
            return false;
        }

        ultimoRevisado.current = revisado;
        formulario.setValue(campo, revisado, { shouldDirty: true, shouldValidate: true });
        setOriginal(texto);

        return true;
    };

    const revisar = () => {
        const texto = lerTexto();
        const jaRevisado = texto === (ultimoRevisado.current ?? formulario.formState.defaultValues?.[campo] ?? "");

        if (!texto || jaRevisado || RascunhoUtil.correcaoDesligada(usuarioId, campo)) {
            return;
        }

        ultimoRevisado.current = texto;
        setOriginal(null);

        const revisao = pedirRevisao(texto).finally(() => {
            if (emAndamento.current === revisao) {
                emAndamento.current = null;
            }
        });

        emAndamento.current = revisao;
    };

    /** Espera a revisão pendente, se houver, e devolve se ela trocou o texto. */
    const concluir = async (): Promise<boolean> => {
        revisar();

        return (await emAndamento.current) ?? false;
    };

    const reverter = () => {
        if (original !== null) {
            formulario.setValue(campo, original, { shouldDirty: true, shouldValidate: true });
        }

        RascunhoUtil.desligarCorrecao(usuarioId, campo);
        setOriginal(null);
    };

    /** Troca o texto do campo; `pronto` dispensa a revisão, que senão fica para a próxima saída ou o envio. */
    const preencher = (texto: string, pronto: boolean) => {
        if (pronto) {
            ultimoRevisado.current = texto;
        }

        setOriginal(null);
        formulario.setValue(campo, texto, { shouldDirty: true, shouldValidate: true });
    };

    return { revisando: isPending, ajustado: original !== null, revisar, concluir, reverter, preencher };
};
