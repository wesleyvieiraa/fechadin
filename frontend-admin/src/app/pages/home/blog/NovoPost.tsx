import LinkVoltar from "../../../components/LinkVoltar";
import styles from "../../../styles/Blog.module.css";
import FormularioPost from "./FormularioPost";

export default function NovoPost() {
    return (
        <div className={styles.paginaEstreita}>
            <header className={styles.topo}>
                <LinkVoltar para="/blog/posts" rotulo="Voltar para os posts" />
                <h2 className={styles.titulo}>Novo post</h2>
            </header>

            <FormularioPost />
        </div>
    );
}
