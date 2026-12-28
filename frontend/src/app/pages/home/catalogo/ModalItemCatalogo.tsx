import { type DadosItemCatalogo, esquemaItemCatalogo, type ItemCatalogo } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import { useSalvarItemCatalogo } from "../../../queries/catalogo.queries";
import styles from "../../../styles/ModalItemCatalogo.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import CamposItemCatalogo from "./CamposItemCatalogo";
import * as CatalogoUtils from "./CatalogoUtils";

type PropsModalItemCatalogo = {
    aoFechar: () => void;
} & (
    | {
          /** Sem ele, cadastra um item novo. */
          item?: undefined;
          aoExcluir?: undefined;
      }
    | { item: ItemCatalogo; aoExcluir: () => void }
);

/** Rola o modal até o elemento assim que ele aparece. */
const mostrar = (elemento: HTMLElement | null) => elemento?.scrollIntoView({ block: "center" });

export default function ModalItemCatalogo({ item, aoFechar, aoExcluir }: PropsModalItemCatalogo) {
    const idFormulario = useId();
    const salvarItem = useSalvarItemCatalogo(item?.id);

    const { control, handleSubmit } = useForm<DadosItemCatalogo>({
        resolver: zodResolver(esquemaItemCatalogo),
        defaultValues: CatalogoUtils.montarValores(item),
    });

    const enviar = handleSubmit((dados) => salvarItem.mutate(dados, { onSuccess: aoFechar }));

    return (
        <Modal
            titulo={item ? "Editar item" : "Novo item"}
            aoFechar={aoFechar}
            rodape={
                <>
                    {item ? (
                        <Botao variante="perigo" disabled={salvarItem.isPending} onClick={aoExcluir}>
                            Excluir
                        </Botao>
                    ) : (
                        <Botao variante="secundario" onClick={aoFechar}>
                            Cancelar
                        </Botao>
                    )}
                    <Botao type="submit" form={idFormulario} carregando={salvarItem.isPending}>
                        Salvar item
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                <CamposItemCatalogo controle={control} />

                {salvarItem.isError ? (
                    <div ref={mostrar}>
                        <Aviso variante="erro">{extrairMensagemErro(salvarItem.error)}</Aviso>
                    </div>
                ) : null}
            </form>
        </Modal>
    );
}
