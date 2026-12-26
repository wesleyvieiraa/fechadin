import { PapelUsuario, type UsuarioLogado } from "@fechadin/shared";
import { useState } from "react";

import Botao from "../../../components/Botao";
import styles from "../../../styles/AcessoExcluirConta.module.css";
import ModalExcluirConta from "./ModalExcluirConta";

/** Botão discreto que abre a exclusão da conta fora dos ajustes; não aparece para quem não é o dono nem no suporte. */
export default function AcessoExcluirConta({ usuario }: { usuario: UsuarioLogado }) {
    const [excluindo, setExcluindo] = useState(false);

    if (usuario.papel !== PapelUsuario.DONO || usuario.suporte) {
        return null;
    }

    return (
        <>
            <Botao variante="texto" className={styles.abrir} onClick={() => setExcluindo(true)}>
                Excluir minha conta
            </Botao>

            {excluindo ? <ModalExcluirConta usuarioId={usuario.id} aoFechar={() => setExcluindo(false)} /> : null}
        </>
    );
}
