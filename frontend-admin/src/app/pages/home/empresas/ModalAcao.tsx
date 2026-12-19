import { type ReactNode, useId } from "react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

type PropsModalAcao = {
    titulo: string;
    textoConfirmar: string;
    carregando: boolean;
    /** Erro da última tentativa; o modal continua aberto com os valores digitados. */
    erro: unknown;
    disabled?: boolean;
    aoEnviar: () => void;
    aoFechar: () => void;
    children: ReactNode;
};

/** Modal com formulário de uma ação do suporte. */
export default function ModalAcao({
    titulo,
    textoConfirmar,
    carregando,
    erro,
    disabled = false,
    aoEnviar,
    aoFechar,
    children,
}: PropsModalAcao) {
    const idFormulario = useId();

    return (
        <Modal
            titulo={titulo}
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={carregando} disabled={disabled}>
                        {textoConfirmar}
                    </Botao>
                </>
            }
        >
            <form
                id={idFormulario}
                className={styles.formulario}
                noValidate
                onSubmit={(evento) => {
                    evento.preventDefault();
                    aoEnviar();
                }}
            >
                {children}
                {erro ? <Aviso variante="erro">{extrairMensagemErro(erro)}</Aviso> : null}
            </form>
        </Modal>
    );
}
