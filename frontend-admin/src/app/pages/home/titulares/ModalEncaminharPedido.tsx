import {
    type DadosPedidoTitular,
    type EmpresaTitular,
    esquemaPedidoTitular,
    NOMES_TIPO_PEDIDO_TITULAR,
    TipoPedidoTitular,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Modal from "../../../components/Modal";
import { useEncaminharPedido } from "../../../queries/titular.queries";
import styles from "../../../styles/Titulares.module.css";
import { alertaSucesso, extrairMensagemErro } from "../../../utils/alerts";

const OPCOES_TIPO = Object.values(TipoPedidoTitular).map((valor) => ({
    valor,
    rotulo: NOMES_TIPO_PEDIDO_TITULAR[valor],
}));

type PropsModalEncaminharPedido = {
    empresa: EmpresaTitular;
    contato: string;
    aoFechar: () => void;
};

export default function ModalEncaminharPedido({ empresa, contato, aoFechar }: PropsModalEncaminharPedido) {
    const idFormulario = useId();
    const encaminhar = useEncaminharPedido();

    const formulario = useForm<DadosPedidoTitular>({
        resolver: zodResolver(esquemaPedidoTitular),
        defaultValues: { empresa_id: empresa.empresa_id, contato, observacao: "" },
    });

    const enviar = formulario.handleSubmit((dados) =>
        encaminhar.mutate(dados, {
            onSuccess: () => {
                aoFechar();
                alertaSucesso(`Pedido encaminhado para ${empresa.empresa_nome}.`);
            },
        }),
    );

    const fechar = () => {
        if (!encaminhar.isPending) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo="Encaminhar pedido"
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" disabled={encaminhar.isPending} onClick={fechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={encaminhar.isPending}>
                        Encaminhar por e-mail
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                <p className={styles.explicacao}>
                    O pedido vai por e-mail para {empresa.dono_email ?? "o dono"}, de {empresa.empresa_nome}, que é quem
                    responde à pessoa. Contato informado: <strong>{contato}</strong>.
                </p>
                <CampoSelecao
                    controle={formulario.control}
                    nome="tipo"
                    rotulo="O que a pessoa pediu"
                    opcoes={OPCOES_TIPO}
                />
                <CampoTextoLongo
                    controle={formulario.control}
                    nome="observacao"
                    rotulo="Detalhes para a empresa (opcional)"
                    textoApoio="Vai no e-mail. Não escreva dados que a pessoa não pediu para repassar."
                    linhas={4}
                    maxLength={2000}
                />
                {encaminhar.isError ? <Aviso variante="erro">{extrairMensagemErro(encaminhar.error)}</Aviso> : null}
            </form>
        </Modal>
    );
}
