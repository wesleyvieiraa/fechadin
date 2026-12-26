import { type DadosLoginAdmin, esquemaLoginAdmin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoTexto from "../../components/CampoTexto";
import { useLogin } from "../../queries/autenticacao.queries";
import styles from "../../styles/LoginPage.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

export default function FormularioSenha({ aoPedirCodigo }: { aoPedirCodigo: () => void }) {
    const login = useLogin();

    const formulario = useForm<DadosLoginAdmin>({
        resolver: zodResolver(esquemaLoginAdmin),
        defaultValues: { email: "", senha: "" },
    });

    const enviar = formulario.handleSubmit((dados) =>
        login.mutate(dados, {
            onSuccess: (usuario) => {
                if (!usuario) {
                    aoPedirCodigo();
                }
            },
        }),
    );

    return (
        <form className={styles.formulario} onSubmit={enviar} noValidate>
            <div>
                <h1 className={styles.titulo}>Entrar</h1>
                <p className={styles.apoio}>
                    Use seu e-mail e senha. Em navegador novo, pedimos também o código do autenticador.
                </p>
            </div>

            {login.isError ? <Aviso variante="erro">{extrairMensagemErro(login.error)}</Aviso> : null}

            <CampoTexto
                controle={formulario.control}
                nome="email"
                rotulo="E-mail"
                tipo="email"
                autoComplete="username"
                placeholder="voce@fechadin.com.br"
            />
            <CampoTexto
                controle={formulario.control}
                nome="senha"
                rotulo="Senha"
                tipo="password"
                autoComplete="current-password"
            />

            <Botao type="submit" className={styles.entrar} carregando={login.isPending}>
                Continuar
            </Botao>
        </form>
    );
}
