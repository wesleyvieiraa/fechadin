import { type DadosAtendimento, esquemaAtendimento } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import Aviso from "../../../components/Aviso";
import BarraAcoes from "../../../components/BarraAcoes";
import Botao from "../../../components/Botao";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import TopoPagina from "../../../components/TopoPagina";
import { useAbrirAtendimento } from "../../../queries/atendimento.queries";
import styles from "../../../styles/NovoAtendimento.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { TIPOS } from "./AjudaUtils";
import CampoImagens from "./CampoImagens";
import CampoTipo from "./CampoTipo";

export default function NovoAtendimento() {
    const navegar = useNavigate();
    const abrirAtendimento = useAbrirAtendimento();
    const { control, handleSubmit } = useForm<DadosAtendimento>({
        resolver: zodResolver(esquemaAtendimento),
        defaultValues: { assunto: "", mensagem: "", anexos: [] },
    });
    const tipo = useWatch({ control, name: "tipo" }) as DadosAtendimento["tipo"] | undefined;

    const enviar = handleSubmit((dados) => {
        abrirAtendimento.mutate(dados, {
            onSuccess: ({ id }) => void navegar(`/ajuda/${id}`, { replace: true }),
        });
    });

    return (
        <form className={styles.pagina} onSubmit={(evento) => void enviar(evento)} noValidate>
            <TopoPagina titulo="Nova mensagem" voltar={{ para: "/ajuda", rotulo: "Voltar para ajuda" }} />

            <div className={`${styles.cartao} ds-entrada`}>
                <CampoTipo controle={control} />
                <CampoTexto
                    controle={control}
                    nome="assunto"
                    rotulo="Assunto"
                    placeholder={tipo ? TIPOS[tipo].exemploAssunto : "Resuma em uma frase"}
                    autoComplete="off"
                    maxLength={120}
                />
                <CampoTextoLongo
                    controle={control}
                    nome="mensagem"
                    rotulo="Mensagem"
                    placeholder={tipo ? TIPOS[tipo].exemploMensagem : "Conte com as suas palavras."}
                    rows={6}
                    maxLength={4000}
                />
                <Controller
                    control={control}
                    name="anexos"
                    render={({ field }) => <CampoImagens valor={field.value} aoMudar={field.onChange} />}
                />

                {abrirAtendimento.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(abrirAtendimento.error)}</Aviso>
                ) : null}
            </div>

            <BarraAcoes>
                <Botao type="submit" carregando={abrirAtendimento.isPending}>
                    <Send size={18} aria-hidden="true" />
                    Enviar mensagem
                </Botao>
            </BarraAcoes>
        </form>
    );
}
