import styles from "../styles/ErroCarregamento.module.css";
import Aviso from "./Aviso";
import Botao from "./Botao";

type PropsErroCarregamento = {
    mensagem?: string;
    aoTentarNovamente: () => void;
};

export default function ErroCarregamento({
    mensagem = "Não foi possível carregar os dados. Verifique a conexão e tente de novo.",
    aoTentarNovamente,
}: PropsErroCarregamento) {
    return (
        <div className={styles.erro}>
            <Aviso variante="erro">{mensagem}</Aviso>
            <Botao variante="secundario" onClick={aoTentarNovamente}>
                Tentar novamente
            </Botao>
        </div>
    );
}
