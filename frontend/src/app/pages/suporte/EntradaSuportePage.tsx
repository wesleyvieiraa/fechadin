import { useEffect, useRef } from "react";
import { Navigate } from "react-router";

import Aviso from "../../components/Aviso";
import Carregando from "../../components/Carregando";
import LinkBotao from "../../components/LinkBotao";
import { useEntrarComoSuporte } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import PaginaAcesso from "../auth/PaginaAcesso";

/** Lê o token do fragmento e tira-o do endereço, para ele não ficar no histórico. */
const lerToken = (): string => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

    window.history.replaceState(null, "", window.location.pathname);

    return token;
};

/** Troca o convite gerado no admin pela sessão de suporte e leva ao painel do cliente. */
export default function EntradaSuportePage() {
    const entrar = useEntrarComoSuporte();
    const iniciou = useRef(false);

    useEffect(() => {
        // O StrictMode roda o efeito duas vezes, e o convite só vale uma.
        if (iniciou.current) {
            return;
        }

        iniciou.current = true;
        entrar.mutate({ token: lerToken() });
    }, [entrar]);

    if (entrar.isSuccess) {
        return <Navigate to="/" replace />;
    }

    if (!entrar.isError) {
        return <Carregando />;
    }

    return (
        <PaginaAcesso>
            <div className={styles.formulario}>
                <h1 className={styles.titulo}>Acesso de suporte</h1>
                <Aviso variante="erro">{extrairMensagemErro(entrar.error)}</Aviso>
                <LinkBotao para="/entrar" variante="secundario">
                    Ir para o login
                </LinkBotao>
            </div>
        </PaginaAcesso>
    );
}
