import { type DadosExcluirConta, esquemaExcluirConta } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTexto from "../../../components/CampoTexto";
import Modal from "../../../components/Modal";
import { useExcluirConta } from "../../../queries/privacidade.queries";
import styles from "../../../styles/PrivacidadeAjustes.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import * as RascunhoUtil from "../../../utils/rascunho";
import AcaoBaixarDados from "./AcaoBaixarDados";

type PropsModalExcluirConta = {
    usuarioId: string;
    aoFechar: () => void;
};

export default function ModalExcluirConta({ usuarioId, aoFechar }: PropsModalExcluirConta) {
    const idFormulario = useId();
    const excluirConta = useExcluirConta();

    const formulario = useForm<DadosExcluirConta>({
        resolver: zodResolver(esquemaExcluirConta),
        defaultValues: { senha: "" },
    });

    /** Recarrega a página para não sobrar nada da conta na memória do navegador. */
    const sair = () => {
        RascunhoUtil.limparUsuario(usuarioId);
        window.location.replace("/entrar?conta_excluida=1");
    };

    const enviar = formulario.handleSubmit((dados) => excluirConta.mutate(dados, { onSuccess: sair }));

    // Depois do sucesso, o botão segue ocupado até a página recarregar.
    const ocupado = excluirConta.isPending || excluirConta.isSuccess;

    const fechar = () => {
        if (!ocupado) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo="Excluir sua conta?"
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" data-foco-inicial disabled={ocupado} onClick={fechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" form={idFormulario} variante="perigo" carregando={ocupado}>
                        Excluir para sempre
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                <p>Tudo é apagado agora e não dá para desfazer. Se quiser guardar uma cópia, baixe seus dados antes.</p>
                <AcaoBaixarDados />
                <CampoTexto
                    controle={formulario.control}
                    nome="senha"
                    rotulo="Digite sua senha para confirmar"
                    tipo="password"
                    autoComplete="current-password"
                />
                {excluirConta.isError ? <Aviso variante="erro">{extrairMensagemErro(excluirConta.error)}</Aviso> : null}
            </form>
        </Modal>
    );
}
