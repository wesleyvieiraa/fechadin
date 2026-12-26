import type { UsuarioLogado } from "@fechadin/shared";
import { Trash2 } from "lucide-react";
import { useState } from "react";

import Botao from "../../../components/Botao";
import Folha from "../../../components/Folha";
import TopoPagina from "../../../components/TopoPagina";
import styles from "../../../styles/PrivacidadeAjustes.module.css";
import BaixarDados from "./BaixarDados";
import ModalExcluirConta from "./ModalExcluirConta";

export default function PrivacidadeAjustes({ usuario }: { usuario: UsuarioLogado }) {
    const [excluindo, setExcluindo] = useState(false);

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo="Privacidade" voltar={{ para: "/ajustes", rotulo: "Voltar para os ajustes" }} />

            <BaixarDados />

            <Folha titulo="Excluir conta" ordem={1}>
                <p>
                    Apaga sua empresa, clientes, orçamentos, PDFs e conversas. Os links que você já enviou param de
                    abrir.
                </p>
                <Botao variante="perigo" className={styles.acao} onClick={() => setExcluindo(true)}>
                    <Trash2 size={20} aria-hidden="true" />
                    Excluir minha conta
                </Botao>
            </Folha>

            {excluindo ? <ModalExcluirConta usuarioId={usuario.id} aoFechar={() => setExcluindo(false)} /> : null}
        </div>
    );
}
