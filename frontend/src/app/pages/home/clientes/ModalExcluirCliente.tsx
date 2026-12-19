import type { Cliente } from "@fechadin/shared";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import { useExcluirCliente } from "../../../queries/cliente.queries";
import styles from "../../../styles/ModalCliente.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

type PropsModalExcluirCliente = {
    cliente: Cliente;
    aoFechar: () => void;
    aoExcluir: () => void;
};

export default function ModalExcluirCliente({ cliente, aoFechar, aoExcluir }: PropsModalExcluirCliente) {
    const excluirCliente = useExcluirCliente(cliente.id);

    return (
        <Modal
            titulo={`Excluir ${cliente.nome}?`}
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" data-foco-inicial onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao
                        variante="perigo"
                        carregando={excluirCliente.isPending}
                        onClick={() => excluirCliente.mutate(undefined, { onSuccess: aoExcluir })}
                    >
                        Excluir cliente
                    </Botao>
                </>
            }
        >
            <div className={styles.formulario}>
                <p>
                    O cadastro é apagado e não dá para desfazer.
                    {cliente.total_orcamentos > 0
                        ? " Os orçamentos continuam na sua lista, com os dados que já estão neles."
                        : null}
                </p>
                {excluirCliente.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(excluirCliente.error)}</Aviso>
                ) : null}
            </div>
        </Modal>
    );
}
