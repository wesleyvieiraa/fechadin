import {
    aplicarMascaraTelefone,
    CanalCodigo,
    esquemaLoginWhatsapp,
    esquemaPedidoCodigoSenha,
    esquemaRedefinirSenha,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { type Resolver, useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoCodigo from "../../components/CampoCodigo";
import CampoTexto from "../../components/CampoTexto";
import styles from "../../styles/Acesso.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

/** Os campos dos dois canais; o schema da etapa valida só os que estão na tela. */
type ValoresCodigo = {
    canal: CanalCodigo;
    email: string;
    whatsapp: string;
    codigo: string;
    senha: string;
};

/** Parte do resultado de `useMutation` que o formulário usa. */
type Mutacao = {
    mutate: (valores: ValoresCodigo, opcoes?: { onSuccess?: () => void }) => void;
    reset: () => void;
    error: Error | null;
    isPending: boolean;
};

type PropsFormularioCodigo = {
    canal: CanalCodigo;
    pedirCodigo: Mutacao;
    confirmar: Mutacao;
    textoConfirmar: string;
    /** Pede também a senha nova junto com o código. */
    comSenhaNova?: boolean;
};

/** Duas etapas no mesmo formulário: o número ou e-mail recebe o código e depois o código é conferido. */
export default function FormularioCodigo({
    canal,
    pedirCodigo,
    confirmar,
    textoConfirmar,
    comSenhaNova = false,
}: PropsFormularioCodigo) {
    const [codigoEnviado, setCodigoEnviado] = useState(false);

    const esquemaConfirmacao = comSenhaNova ? esquemaRedefinirSenha : esquemaLoginWhatsapp;
    const esquemaEtapa = codigoEnviado ? esquemaConfirmacao : esquemaPedidoCodigoSenha;
    const porEmail = canal === CanalCodigo.EMAIL;

    const formulario = useForm<ValoresCodigo>({
        resolver: zodResolver(esquemaEtapa) as unknown as Resolver<ValoresCodigo>,
        defaultValues: { canal, email: "", whatsapp: "", codigo: "", senha: "" },
    });

    /** Cada etapa começa sem envio registrado; senão, o código mostraria erro desde o primeiro dígito. */
    const abrirEtapaCodigo = () => {
        formulario.reset(undefined, { keepValues: true });
        setCodigoEnviado(true);
    };

    const enviarCodigo = (valores: ValoresCodigo) => {
        confirmar.reset();
        pedirCodigo.mutate(valores, { onSuccess: abrirEtapaCodigo });
    };

    const enviar = formulario.handleSubmit((valores) => {
        if (codigoEnviado) {
            confirmar.mutate(valores);
        } else {
            enviarCodigo(valores);
        }
    });

    const trocarDestino = () => {
        confirmar.reset();
        pedirCodigo.reset();
        formulario.resetField("codigo");
        setCodigoEnviado(false);
    };

    const erro = confirmar.error ?? pedirCodigo.error;

    return (
        <form className={styles.formulario} onSubmit={enviar} noValidate>
            {erro ? <Aviso variante="erro">{extrairMensagemErro(erro)}</Aviso> : null}

            {codigoEnviado ? (
                <>
                    <Aviso>
                        Se {formulario.getValues(canal)} tiver conta, o código chega{" "}
                        {porEmail ? "por e-mail" : "no WhatsApp"} em instantes.
                    </Aviso>
                    <CampoCodigo
                        controle={formulario.control}
                        nome="codigo"
                        textoApoio="6 dígitos. Vale por 10 minutos."
                    />
                    {comSenhaNova ? (
                        <CampoTexto
                            controle={formulario.control}
                            nome="senha"
                            rotulo="Senha nova"
                            textoApoio="8 caracteres ou mais."
                            tipo="password"
                            autoComplete="new-password"
                        />
                    ) : null}
                </>
            ) : porEmail ? (
                <CampoTexto
                    controle={formulario.control}
                    nome="email"
                    rotulo="E-mail"
                    tipo="email"
                    autoComplete="username"
                />
            ) : (
                <CampoTexto
                    controle={formulario.control}
                    nome="whatsapp"
                    rotulo="WhatsApp"
                    tipo="tel"
                    autoComplete="tel-national"
                    placeholder="(42) 99999-1234"
                    formatar={aplicarMascaraTelefone}
                />
            )}

            <Botao type="submit" carregando={confirmar.isPending || pedirCodigo.isPending}>
                {codigoEnviado ? textoConfirmar : "Receber código"}
            </Botao>

            {codigoEnviado ? (
                <>
                    <Botao
                        variante="texto"
                        disabled={pedirCodigo.isPending}
                        onClick={() => enviarCodigo(formulario.getValues())}
                    >
                        Reenviar código
                    </Botao>
                    <Botao variante="texto" onClick={trocarDestino}>
                        {porEmail ? "Usar outro e-mail" : "Usar outro número"}
                    </Botao>
                </>
            ) : null}
        </form>
    );
}
