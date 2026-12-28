import type { ItemCatalogo } from "@fechadin/shared";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import { useExcluirItemCatalogo } from "../../../queries/catalogo.queries";
import styles from "../../../styles/ModalItemCatalogo.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

type PropsModalExcluirItem = { item: ItemCatalogo; aoFechar: () => void };

export default function ModalExcluirItem({ item, aoFechar }: PropsModalExcluirItem) {
    const excluirItem = useExcluirItemCatalogo(item.id);

    return (
        <Modal
            titulo={`Excluir ${item.nome}?`}
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" data-foco-inicial onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao
                        variante="perigo"
                        carregando={excluirItem.isPending}
                        onClick={() => excluirItem.mutate(undefined, { onSuccess: aoFechar })}
                    >
                        Excluir item
                    </Botao>
                </>
            }
        >
            <div className={styles.formulario}>
                <p>
                    O item sai do catálogo e não dá para desfazer. Os orçamentos já feitos não mudam, e o preço que você
                    enviou neles ainda pode ser sugerido.
                </p>
                {excluirItem.isError ? <Aviso variante="erro">{extrairMensagemErro(excluirItem.error)}</Aviso> : null}
            </div>
        </Modal>
    );
}
