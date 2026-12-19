import { CanalCodigo } from "@fechadin/shared";
import { useState } from "react";
import { Link } from "react-router";

import { usePedirCodigoSenha, useRedefinirSenha } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import FormularioCodigo from "./FormularioCodigo";
import PaginaAcesso from "./PaginaAcesso";
import SeletorModo from "./SeletorModo";

const CANAIS = [
    { chave: CanalCodigo.EMAIL, rotulo: "Por e-mail" },
    { chave: CanalCodigo.WHATSAPP, rotulo: "Pelo WhatsApp" },
];

export default function RedefinirSenhaPage() {
    const [canal, setCanal] = useState<CanalCodigo>(CanalCodigo.EMAIL);
    const pedirCodigo = usePedirCodigoSenha();
    const redefinirSenha = useRedefinirSenha();

    const mudarCanal = (novoCanal: CanalCodigo) => {
        pedirCodigo.reset();
        redefinirSenha.reset();
        setCanal(novoCanal);
    };

    return (
        <PaginaAcesso>
            <h1 className={styles.titulo}>Criar senha nova</h1>
            <p className={styles.apoio}>Por onde você quer receber o código?</p>

            <SeletorModo rotulo="Onde receber o código" modos={CANAIS} atual={canal} aoMudar={mudarCanal} />

            <FormularioCodigo
                key={canal}
                comSenhaNova
                canal={canal}
                pedirCodigo={pedirCodigo}
                confirmar={redefinirSenha}
                textoConfirmar="Salvar e entrar"
            />

            <Link to="/entrar" className={styles.link}>
                Voltar para entrar
            </Link>
        </PaginaAcesso>
    );
}
