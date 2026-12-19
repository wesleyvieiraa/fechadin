import { type ReactNode, type SubmitEventHandler, useEffect, useRef } from "react";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import styles from "../../styles/PainelResposta.module.css";

type PropsPainelResposta = {
    titulo: string;
    textoEnviar: string;
    enviando: boolean;
    mensagemErro: string | null;
    aoEnviar: SubmitEventHandler<HTMLFormElement>;
    aoVoltar: () => void;
    children: ReactNode;
};

/** Formulário de resposta do cliente; ao abrir, rola até ficar visível e põe o foco no primeiro campo. */
export default function PainelResposta({
    titulo,
    textoEnviar,
    enviando,
    mensagemErro,
    aoEnviar,
    aoVoltar,
    children,
}: PropsPainelResposta) {
    const referenciaFormulario = useRef<HTMLFormElement>(null);

    useEffect(() => {
        const formulario = referenciaFormulario.current;

        formulario?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
        formulario?.scrollIntoView({ block: "center" });
    }, []);

    return (
        <form ref={referenciaFormulario} className={`${styles.painel} ds-entrada`} noValidate onSubmit={aoEnviar}>
            <h2>{titulo}</h2>
            {children}
            {mensagemErro ? <Aviso variante="erro">{mensagemErro}</Aviso> : null}
            <div className={styles.botoes}>
                <Botao variante="secundario" className={styles.voltar} disabled={enviando} onClick={aoVoltar}>
                    Voltar
                </Botao>
                <Botao type="submit" className={styles.enviar} carregando={enviando}>
                    {textoEnviar}
                </Botao>
            </div>
        </form>
    );
}
