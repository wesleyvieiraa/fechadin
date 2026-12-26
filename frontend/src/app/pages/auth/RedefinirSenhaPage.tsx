import { CanalCodigo } from "@fechadin/shared";
import { useState } from "react";
import { Link } from "react-router";

import { useConferirCodigoSenha, usePedirCodigoSenha } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import FormularioCodigo from "./FormularioCodigo";
import FormularioSenhaNova from "./FormularioSenhaNova";
import PaginaAcesso from "./PaginaAcesso";
import SeletorModo from "./SeletorModo";

const CANAIS = [
    { chave: CanalCodigo.EMAIL, rotulo: "Por e-mail" },
    { chave: CanalCodigo.WHATSAPP, rotulo: "Pelo WhatsApp" },
];

export default function RedefinirSenhaPage() {
    const [canal, setCanal] = useState<CanalCodigo>(CanalCodigo.EMAIL);
    const pedirCodigo = usePedirCodigoSenha();
    const conferirCodigo = useConferirCodigoSenha();
    const [token, setToken] = useState<string | null>(null);

    const mudarCanal = (novoCanal: CanalCodigo) => {
        pedirCodigo.reset();
        conferirCodigo.reset();
        setCanal(novoCanal);
    };

    const pedirOutroCodigo = () => {
        pedirCodigo.reset();
        conferirCodigo.reset();
        setToken(null);
    };

    if (token) {
        return (
            <PaginaAcesso>
                <h1 className={styles.titulo}>Criar senha nova</h1>
                <p className={styles.apoio}>Código confirmado. Agora escolha a senha nova.</p>

                <FormularioSenhaNova token={token} aoPedirOutroCodigo={pedirOutroCodigo} />

                <Link to="/entrar" className={styles.link}>
                    Voltar para entrar
                </Link>
            </PaginaAcesso>
        );
    }

    return (
        <PaginaAcesso>
            <h1 className={styles.titulo}>Esqueci a senha</h1>
            <p className={styles.apoio}>Por onde você quer receber o código?</p>

            <SeletorModo rotulo="Onde receber o código" modos={CANAIS} atual={canal} aoMudar={mudarCanal} />

            <FormularioCodigo
                key={canal}
                canal={canal}
                pedirCodigo={pedirCodigo}
                confirmar={conferirCodigo}
                textoConfirmar="Confirmar código"
                aoConfirmar={(resposta) => setToken(resposta.token)}
            />

            <Link to="/entrar" className={styles.link}>
                Voltar para entrar
            </Link>
        </PaginaAcesso>
    );
}
