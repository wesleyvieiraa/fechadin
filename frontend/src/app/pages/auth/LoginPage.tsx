import { CanalCodigo } from "@fechadin/shared";
import { useState } from "react";
import { useSearchParams } from "react-router";

import Aviso from "../../components/Aviso";
import { useLoginWhatsapp, usePedirCodigoLogin } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import { Constants } from "../../utils/Constants";
import FormularioCodigo from "./FormularioCodigo";
import FormularioSenha from "./FormularioSenha";
import PaginaAcesso from "./PaginaAcesso";
import SeletorModo from "./SeletorModo";

const MODOS = [
    { chave: "senha", rotulo: "Com senha" },
    { chave: "whatsapp", rotulo: "Pelo WhatsApp" },
] as const;

type Modo = (typeof MODOS)[number]["chave"];

export default function LoginPage() {
    const [modo, setModo] = useState<Modo>("senha");
    const [parametros] = useSearchParams();
    const pedirCodigo = usePedirCodigoLogin();
    const loginWhatsapp = useLoginWhatsapp();

    const mudarModo = (novoModo: Modo) => {
        pedirCodigo.reset();
        loginWhatsapp.reset();
        setModo(novoModo);
    };

    return (
        <PaginaAcesso>
            <h1 className={styles.titulo}>Entrar</h1>

            {parametros.has("conta_excluida") ? (
                <Aviso variante="sucesso">Sua conta foi excluída e os dados estão sendo apagados.</Aviso>
            ) : null}

            <SeletorModo rotulo="Como entrar" modos={MODOS} atual={modo} aoMudar={mudarModo} />

            {modo === "senha" ? (
                <FormularioSenha />
            ) : (
                <FormularioCodigo
                    canal={CanalCodigo.WHATSAPP}
                    pedirCodigo={pedirCodigo}
                    confirmar={loginWhatsapp}
                    textoConfirmar="Entrar"
                />
            )}

            <p className={styles.apoio}>
                Ainda não tem conta? <a href={Constants.urlCadastro}>Criar conta</a>
            </p>
        </PaginaAcesso>
    );
}
