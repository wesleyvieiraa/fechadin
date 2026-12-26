import {
    aplicarMascaraTelefone,
    CanalCodigo,
    type EsperaCodigo,
    esquemaConferirCodigo,
    esquemaPedidoCodigoSenha,
    formatarContagem,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { type Resolver, useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoCodigo from "../../components/CampoCodigo";
import CampoTexto from "../../components/CampoTexto";
import { useContagem } from "../../hooks/useContagem";
import styles from "../../styles/Acesso.module.css";
import { extrairEspera, extrairMensagemErro } from "../../utils/alerts";

/** Os campos dos dois canais; o schema da etapa valida só os que estão na tela. */
type ValoresCodigo = {
    canal: CanalCodigo;
    email: string;
    whatsapp: string;
    codigo: string;
};

/** Parte do resultado de `useMutation` que o formulário usa. */
type Mutacao<Resposta> = {
    mutate: (
        valores: ValoresCodigo,
        opcoes?: { onSuccess?: (resposta: Resposta) => void; onError?: (erro: Error) => void },
    ) => void;
    reset: () => void;
    error: Error | null;
    isPending: boolean;
};

type PropsFormularioCodigo<Confirmacao> = {
    canal: CanalCodigo;
    pedirCodigo: Mutacao<EsperaCodigo>;
    confirmar: Mutacao<Confirmacao>;
    textoConfirmar: string;
    aoConfirmar?: (resposta: Confirmacao) => void;
};

/** Duas etapas no mesmo formulário: o número ou e-mail recebe o código e depois o código é conferido. */
export default function FormularioCodigo<Confirmacao>({
    canal,
    pedirCodigo,
    confirmar,
    textoConfirmar,
    aoConfirmar,
}: PropsFormularioCodigo<Confirmacao>) {
    const [codigoEnviado, setCodigoEnviado] = useState(false);
    const espera = useContagem();

    const esquemaEtapa = codigoEnviado ? esquemaConferirCodigo : esquemaPedidoCodigoSenha;
    const porEmail = canal === CanalCodigo.EMAIL;

    const formulario = useForm<ValoresCodigo>({
        resolver: zodResolver(esquemaEtapa) as unknown as Resolver<ValoresCodigo>,
        defaultValues: { canal, email: "", whatsapp: "", codigo: "" },
    });

    /** Cada etapa começa sem envio registrado; senão, o código mostraria erro desde o primeiro dígito. */
    const abrirEtapaCodigo = (aguardarSegundos: number) => {
        espera.iniciar(aguardarSegundos);
        formulario.reset(undefined, { keepValues: true });
        setCodigoEnviado(true);
    };

    const enviarCodigo = (valores: ValoresCodigo) => {
        confirmar.reset();
        pedirCodigo.mutate(valores, {
            onSuccess: ({ aguardar_segundos }) => abrirEtapaCodigo(aguardar_segundos),
            onError: (erro) => {
                const aguardarSegundos = extrairEspera(erro);

                // O código pedido antes, talvez em outro navegador, ainda pode ser digitado.
                if (aguardarSegundos !== null) {
                    abrirEtapaCodigo(aguardarSegundos);
                }
            },
        });
    };

    const enviar = formulario.handleSubmit((valores) => {
        if (codigoEnviado) {
            confirmar.mutate(valores, { onSuccess: aoConfirmar });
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

    const erroPedido = extrairEspera(pedirCodigo.error) === null ? pedirCodigo.error : null;
    const erro = confirmar.error ?? erroPedido;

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
                        className={styles.reenviar}
                        disabled={pedirCodigo.isPending || espera.restantes > 0}
                        onClick={() => enviarCodigo(formulario.getValues())}
                    >
                        {espera.restantes > 0
                            ? `Reenviar código em ${formatarContagem(espera.restantes)}`
                            : "Reenviar código"}
                    </Botao>
                    <Botao variante="texto" onClick={trocarDestino}>
                        {porEmail ? "Usar outro e-mail" : "Usar outro número"}
                    </Botao>
                </>
            ) : null}
        </form>
    );
}
