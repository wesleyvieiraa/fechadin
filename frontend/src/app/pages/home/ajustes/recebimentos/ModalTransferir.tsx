import { type DadosTransferencia, esquemaTransferencia, formatarCentavos, TipoChavePix } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import CampoNumero from "../../../../components/CampoNumero";
import CampoSelecao from "../../../../components/CampoSelecao";
import CampoTexto from "../../../../components/CampoTexto";
import Modal from "../../../../components/Modal";
import { useTransferir } from "../../../../queries/recebimento.queries";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as RecebimentosUtils from "./RecebimentosUtils";

type PropsModalTransferir = { saldoCentavos: number; aoFechar: () => void };

/** Pix do saldo para uma chave da pessoa, confirmado com a senha dela. */
export default function ModalTransferir({ saldoCentavos, aoFechar }: PropsModalTransferir) {
    const idFormulario = useId();
    const transferir = useTransferir();
    const [saldoInicial] = useState(saldoCentavos);
    const formulario = useForm<DadosTransferencia>({
        resolver: zodResolver(esquemaTransferencia),
        defaultValues: {
            pedido_id: crypto.randomUUID(),
            valor_centavos: saldoInicial,
            tipo_chave: TipoChavePix.CPF,
            chave_pix: "",
            senha: "",
        },
    });
    const { control, setValue, setError } = formulario;
    const [tipoChave, valorCentavos] = useWatch({ control, name: ["tipo_chave", "valor_centavos"] });

    /** Recusado, o pedido terminou e o próximo é outro; sem resposta, repetir o mesmo não transfere duas vezes. */
    const renovarPedido = (erro: Error) => {
        if (isAxiosError(erro) && erro.response && erro.response.status < 500) {
            setValue("pedido_id", crypto.randomUUID());
        }
    };

    const enviar = formulario.handleSubmit((dados) => {
        if (dados.valor_centavos > saldoInicial) {
            setError(
                "valor_centavos",
                { message: `Você tem ${formatarCentavos(saldoInicial)}.` },
                { shouldFocus: true },
            );

            return;
        }

        transferir.mutate(dados, { onError: renovarPedido });
    });
    const fechar = () => {
        if (!transferir.isPending) {
            aoFechar();
        }
    };

    if (transferir.isSuccess) {
        return (
            <Modal
                titulo="Transferência pedida"
                aoFechar={aoFechar}
                rodape={
                    <Botao data-foco-inicial onClick={aoFechar}>
                        Fechar
                    </Botao>
                }
            >
                <Aviso variante="sucesso">
                    {formatarCentavos(transferir.variables.valor_centavos)} a caminho da sua chave Pix. Acompanhe na
                    lista de transferências.
                </Aviso>
            </Modal>
        );
    }

    return (
        <Modal
            titulo="Transferir para o seu banco"
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" disabled={transferir.isPending} onClick={fechar}>
                        Voltar
                    </Botao>
                    <Botao type="submit" variante="dinheiro" form={idFormulario} carregando={transferir.isPending}>
                        Transferir {valorCentavos ? formatarCentavos(valorCentavos) : ""}
                    </Botao>
                </>
            }
        >
            <form
                id={idFormulario}
                className={styles.transferencia}
                onSubmit={(evento) => void enviar(evento)}
                noValidate
            >
                <CampoNumero
                    controle={control}
                    nome="valor_centavos"
                    rotulo="Valor"
                    textoApoio={`Você tem ${formatarCentavos(saldoInicial)}.`}
                    formato="moeda"
                />
                <CampoSelecao
                    controle={control}
                    nome="tipo_chave"
                    rotulo="Tipo da chave Pix"
                    opcoes={RecebimentosUtils.OPCOES_TIPO_CHAVE}
                />
                <CampoTexto
                    key={tipoChave}
                    controle={control}
                    nome="chave_pix"
                    rotulo="Sua chave Pix"
                    formatar={(texto) => RecebimentosUtils.formatarChave(tipoChave, texto)}
                    autoComplete="off"
                    maxLength={254}
                />
                <CampoTexto
                    controle={control}
                    nome="senha"
                    rotulo="Sua senha do FechaDin"
                    tipo="password"
                    autoComplete="current-password"
                />
                <p>Confira a chave: um Pix feito não pode ser cancelado.</p>
                {transferir.isError ? <Aviso variante="erro">{extrairMensagemErro(transferir.error)}</Aviso> : null}
            </form>
        </Modal>
    );
}
