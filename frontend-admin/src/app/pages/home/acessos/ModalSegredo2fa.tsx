import type { Segredo2fa } from "@fechadin/shared";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Modal from "../../../components/Modal";
import styles from "../../../styles/ModalSegredo2fa.module.css";

type PropsModalSegredo2fa = {
    segredo: Segredo2fa;
    aoFechar: () => void;
};

export default function ModalSegredo2fa({ segredo, aoFechar }: PropsModalSegredo2fa) {
    return (
        <Modal
            titulo="Cadastre o aplicativo autenticador"
            aoFechar={aoFechar}
            rodape={<Botao onClick={aoFechar}>Já cadastrei</Botao>}
        >
            <div className={styles.conteudo}>
                <p>Quem vai usar a conta lê este código no Google Authenticator, Authy ou parecido.</p>
                <img src={segredo.qr_code} alt="QR Code do aplicativo autenticador" width={240} height={240} />
                <p>
                    Se não conseguir ler, digite a chave:
                    <code className={styles.chave}>{segredo.segredo.match(/.{1,4}/g)?.join(" ")}</code>
                </p>
                <Aviso variante="alerta">
                    Este código só aparece agora. Se perder, troque o código de acesso na lista de administradores.
                </Aviso>
            </div>
        </Modal>
    );
}
