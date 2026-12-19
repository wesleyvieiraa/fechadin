import { montarMetadata } from "../../utils/seo";
import Cabecalho from "../_componentes/Cabecalho";
import styles from "./Cadastro.module.css";
import Cadastro from "./Cadastro";

export const metadata = montarMetadata({
    titulo: "Criar conta - FechaDin",
    descricao: "Crie sua conta no FechaDin e monte orçamentos profissionais pelo WhatsApp. Sem cartão de crédito.",
    caminho: "/cadastro/",
});

export default function CadastroPage() {
    return (
        <>
            <Cabecalho />
            <main className={styles.pagina}>
                <Cadastro />
            </main>
        </>
    );
}
