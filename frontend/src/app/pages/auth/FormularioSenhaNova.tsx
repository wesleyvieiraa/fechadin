import { type DadosRedefinirSenha, esquemaRedefinirSenha } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoTexto from "../../components/CampoTexto";
import { useRedefinirSenha } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

type PropsFormularioSenhaNova = {
    /** Autorização recebida na conferência do código. */
    token: string;
    aoPedirOutroCodigo: () => void;
};

export default function FormularioSenhaNova({ token, aoPedirOutroCodigo }: PropsFormularioSenhaNova) {
    const redefinirSenha = useRedefinirSenha();

    const formulario = useForm<DadosRedefinirSenha>({
        resolver: zodResolver(esquemaRedefinirSenha),
        defaultValues: { token, senha: "", confirmacao_senha: "" },
    });

    const salvar = formulario.handleSubmit((dados) => redefinirSenha.mutate(dados));

    return (
        <form className={styles.formulario} onSubmit={salvar} noValidate>
            {redefinirSenha.isError ? <Aviso variante="erro">{extrairMensagemErro(redefinirSenha.error)}</Aviso> : null}

            <CampoTexto
                controle={formulario.control}
                nome="senha"
                rotulo="Senha nova"
                textoApoio="8 caracteres ou mais."
                tipo="password"
                autoComplete="new-password"
            />
            <CampoTexto
                controle={formulario.control}
                nome="confirmacao_senha"
                rotulo="Repita a senha nova"
                tipo="password"
                autoComplete="new-password"
            />

            <Botao type="submit" carregando={redefinirSenha.isPending}>
                Salvar e entrar
            </Botao>

            {redefinirSenha.isError ? (
                <Botao variante="texto" onClick={aoPedirOutroCodigo}>
                    Pedir outro código
                </Botao>
            ) : null}
        </form>
    );
}
