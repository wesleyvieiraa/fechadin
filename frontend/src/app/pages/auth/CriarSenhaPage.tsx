import { type DadosTrocarSenhaProvisoria, esquemaTrocarSenhaProvisoria } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoTexto from "../../components/CampoTexto";
import { useTrocarSenhaProvisoria } from "../../queries/autenticacao.queries";
import styles from "../../styles/Acesso.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import PaginaAcesso from "./PaginaAcesso";

/** Primeiro acesso de quem criou a conta pelo WhatsApp: troca a senha provisória antes de abrir a plataforma. */
export default function CriarSenhaPage() {
    const trocarSenha = useTrocarSenhaProvisoria();

    const formulario = useForm<DadosTrocarSenhaProvisoria>({
        resolver: zodResolver(esquemaTrocarSenhaProvisoria),
        defaultValues: { senha: "" },
    });

    const salvar = formulario.handleSubmit((dados) => trocarSenha.mutate(dados));

    return (
        <PaginaAcesso>
            <h1 className={styles.titulo}>Crie sua senha</h1>
            <p className={styles.apoio}>
                Ela substitui a senha provisória que você recebeu no WhatsApp. Use 8 caracteres ou mais.
            </p>

            <form className={styles.formulario} onSubmit={salvar} noValidate>
                {trocarSenha.isError ? <Aviso variante="erro">{extrairMensagemErro(trocarSenha.error)}</Aviso> : null}

                <CampoTexto
                    controle={formulario.control}
                    nome="senha"
                    rotulo="Senha nova"
                    tipo="password"
                    autoComplete="new-password"
                />

                <Botao type="submit" carregando={trocarSenha.isPending}>
                    Salvar e continuar
                </Botao>
            </form>
        </PaginaAcesso>
    );
}
