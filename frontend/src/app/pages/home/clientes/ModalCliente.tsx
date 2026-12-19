import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type Cliente,
    type DadosCliente,
    esquemaCliente,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTexto from "../../../components/CampoTexto";
import Modal from "../../../components/Modal";
import { useSalvarCliente } from "../../../queries/cliente.queries";
import styles from "../../../styles/ModalCliente.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import BotaoContatos from "./BotaoContatos";
import * as ClientesUtils from "./ClientesUtils";

type PropsModalCliente = {
    /** Sem ele, cadastra um cliente novo. */
    cliente?: Cliente;
    aoFechar: () => void;
    aoSalvar: (cliente: Cliente) => void;
};

/** Rola o modal até o elemento assim que ele aparece. */
const mostrar = (elemento: HTMLElement | null) => elemento?.scrollIntoView({ block: "center" });

export default function ModalCliente({ cliente, aoFechar, aoSalvar }: PropsModalCliente) {
    const idFormulario = useId();
    const salvarCliente = useSalvarCliente(cliente?.id);

    const formulario = useForm<DadosCliente>({
        resolver: zodResolver(esquemaCliente),
        defaultValues: ClientesUtils.montarValores(cliente),
    });
    const { control } = formulario;

    const enviar = formulario.handleSubmit((dados) => salvarCliente.mutate(dados, { onSuccess: aoSalvar }));

    const preencher = (contato: ClientesUtils.ContatoAgenda) => {
        formulario.reset(
            { ...formulario.getValues(), ...ClientesUtils.converterContato(contato) },
            { keepDefaultValues: true },
        );
    };

    return (
        <Modal
            titulo={cliente ? "Editar cliente" : "Novo cliente"}
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" form={idFormulario} carregando={salvarCliente.isPending}>
                        Salvar cliente
                    </Botao>
                </>
            }
        >
            <form id={idFormulario} className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                {cliente ? null : <BotaoContatos aoEscolher={preencher} />}

                <CampoTexto controle={control} nome="nome" rotulo="Nome" autoComplete="off" maxLength={120} />
                <CampoTexto
                    controle={control}
                    nome="telefone"
                    rotulo="WhatsApp ou telefone (opcional)"
                    textoApoio="Com ele, os próximos orçamentos entram sozinhos no histórico deste cliente."
                    tipo="tel"
                    formatar={aplicarMascaraTelefone}
                    autoComplete="off"
                />
                <CampoTexto
                    controle={control}
                    nome="email"
                    rotulo="E-mail (opcional)"
                    tipo="email"
                    autoComplete="off"
                />
                <CampoTexto
                    controle={control}
                    nome="documento"
                    rotulo="CPF ou CNPJ (opcional)"
                    formatar={aplicarMascaraDocumento}
                    autoComplete="off"
                />
                <CampoTexto
                    controle={control}
                    nome="endereco"
                    rotulo="Endereço da obra (opcional)"
                    placeholder="Rua, número, bairro"
                    autoComplete="off"
                    maxLength={200}
                />

                {salvarCliente.isError ? (
                    <div ref={mostrar}>
                        <Aviso variante="erro">{extrairMensagemErro(salvarCliente.error)}</Aviso>
                    </div>
                ) : null}
            </form>
        </Modal>
    );
}
