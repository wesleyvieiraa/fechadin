import { type DadosItemCatalogo, esquemaItemCatalogo } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import styles from "../../../styles/ModalItemCatalogo.module.css";
import CamposItemCatalogo from "./CamposItemCatalogo";
import * as CatalogoUtils from "./CatalogoUtils";
import type { ItemConferencia } from "./ImportacaoUtils";

type PropsModalItemImportacao = {
    item: ItemConferencia;
    aoFechar: () => void;
    aoSalvar: (dados: DadosItemCatalogo) => void;
};

/** Corrige o item lido só na conferência; o catálogo não muda. */
export default function ModalItemImportacao({ item, aoFechar, aoSalvar }: PropsModalItemImportacao) {
    const idFormulario = useId();
    const { control, handleSubmit } = useForm<DadosItemCatalogo>({
        resolver: zodResolver(esquemaItemCatalogo),
        defaultValues: CatalogoUtils.montarValores(item),
    });

    return (
        <Modal
            titulo="Corrigir item"
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" form={idFormulario}>
                        Corrigir
                    </Botao>
                </>
            }
        >
            <form
                id={idFormulario}
                className={styles.formulario}
                onSubmit={(evento) => void handleSubmit(aoSalvar)(evento)}
                noValidate
            >
                <CamposItemCatalogo controle={control} />
            </form>
        </Modal>
    );
}
