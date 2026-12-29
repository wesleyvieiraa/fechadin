import { NOME_PRODUTO } from "@fechadin/shared";
import Link from "next/link";

import { RESPONSAVEL } from "../../conteudo/responsavel";
import BotaoPreferenciasCookies from "./BotaoPreferenciasCookies";
import styles from "./Rodape.module.css";

const PRODUTO = [
    { rotulo: "Como funciona", caminho: "/como-funciona/" },
    { rotulo: "Preços", caminho: "/precos/" },
    { rotulo: "Gerador de orçamento grátis", caminho: "/gerador-de-orcamento/" },
    { rotulo: "Modelos por profissão", caminho: "/modelos/" },
    { rotulo: "Blog", caminho: "/blog/" },
    { rotulo: "Criar conta", caminho: "/cadastro/" },
];

const LEGAL = [
    { rotulo: "Termos de uso", caminho: "/termos/" },
    { rotulo: "Privacidade", caminho: "/privacidade/" },
    { rotulo: "Política de cookies", caminho: "/cookies/" },
    { rotulo: "Tratamento de dados", caminho: "/dpa/" },
];

export default function Rodape() {
    return (
        <footer className={styles.rodape}>
            <div className={styles.conteudo}>
                <div className={styles.marca}>
                    <strong>{NOME_PRODUTO}</strong>
                    <span>Do orçamento ao dinheiro no bolso.</span>
                    <small>
                        {RESPONSAVEL.nome} - CNPJ {RESPONSAVEL.cnpj}
                    </small>
                </div>

                <nav aria-label="Produto" className={styles.coluna}>
                    <h2>Produto</h2>
                    {PRODUTO.map(({ rotulo, caminho }) => (
                        <Link key={caminho} href={caminho}>
                            {rotulo}
                        </Link>
                    ))}
                </nav>

                <nav aria-label="Documentos" className={styles.coluna}>
                    <h2>Documentos</h2>
                    {LEGAL.map(({ rotulo, caminho }) => (
                        <Link key={caminho} href={caminho}>
                            {rotulo}
                        </Link>
                    ))}
                    <BotaoPreferenciasCookies />
                </nav>
            </div>
        </footer>
    );
}
