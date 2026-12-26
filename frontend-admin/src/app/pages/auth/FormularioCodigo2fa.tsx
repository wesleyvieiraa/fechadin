import { type DadosCodigoAdmin, DIAS_NAVEGADOR_CONFIAVEL, esquemaCodigoAdmin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoCodigo from "../../components/CampoCodigo";
import { useConfirmarCodigo } from "../../queries/autenticacao.queries";
import styles from "../../styles/LoginPage.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

export default function FormularioCodigo2fa({ aoVoltar }: { aoVoltar: () => void }) {
    const confirmarCodigo = useConfirmarCodigo();

    const formulario = useForm<DadosCodigoAdmin>({
        resolver: zodResolver(esquemaCodigoAdmin),
        defaultValues: { codigo_2fa: "", confiar_navegador: false },
    });

    const enviar = formulario.handleSubmit((dados) =>
        confirmarCodigo.mutate(dados, {
            onError: () => {
                formulario.resetField("codigo_2fa");
                formulario.setFocus("codigo_2fa");
            },
        }),
    );

    return (
        <form className={styles.formulario} onSubmit={enviar} noValidate>
            <div>
                <h1 className={styles.titulo}>Código de verificação</h1>
                <p className={styles.apoio}>Abra o aplicativo autenticador e digite o código de 6 dígitos.</p>
            </div>

            {confirmarCodigo.isError ? (
                <Aviso variante="erro">{extrairMensagemErro(confirmarCodigo.error)}</Aviso>
            ) : null}

            <CampoCodigo controle={formulario.control} nome="codigo_2fa" />

            <label className={styles.confiar}>
                <input type="checkbox" {...formulario.register("confiar_navegador")} />
                <span>
                    <b>Confiar neste navegador</b>
                    <small>
                        Por {DIAS_NAVEGADOR_CONFIAVEL} dias, entre só com e-mail e senha. Não marque em computador
                        compartilhado.
                    </small>
                </span>
            </label>

            <Botao type="submit" className={styles.entrar} carregando={confirmarCodigo.isPending}>
                Entrar
            </Botao>
            <Botao variante="texto" disabled={confirmarCodigo.isPending} onClick={aoVoltar}>
                Voltar
            </Botao>
        </form>
    );
}
