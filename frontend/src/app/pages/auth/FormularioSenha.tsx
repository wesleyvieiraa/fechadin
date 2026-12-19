import { type DadosLogin, esquemaLogin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoTexto from "../../components/CampoTexto";
import { useLogin } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

export default function FormularioSenha() {
    const login = useLogin();

    const formulario = useForm<DadosLogin>({
        resolver: zodResolver(esquemaLogin),
        defaultValues: { email: "", senha: "" },
    });

    const entrar = formulario.handleSubmit((dados) => login.mutate(dados));

    return (
        <form className={styles.formulario} onSubmit={entrar} noValidate>
            {login.isError ? <Aviso variante="erro">{extrairMensagemErro(login.error)}</Aviso> : null}

            <CampoTexto
                controle={formulario.control}
                nome="email"
                rotulo="E-mail"
                tipo="email"
                autoComplete="username"
            />
            <CampoTexto
                controle={formulario.control}
                nome="senha"
                rotulo="Senha"
                tipo="password"
                autoComplete="current-password"
            />
            <Link to="/redefinir-senha" className={styles.link}>
                Esqueci a senha
            </Link>

            <Botao type="submit" carregando={login.isPending}>
                Entrar
            </Botao>
        </form>
    );
}
