import { type DadosMensagemAtendimento, esquemaMensagemAtendimento } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { Controller, useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import { useResponderAtendimento } from "../../../queries/atendimento.queries";
import styles from "../../../styles/DetalhesAtendimento.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import CampoImagens from "./CampoImagens";

export default function FormularioResposta({ atendimentoId }: { atendimentoId: string }) {
    const responder = useResponderAtendimento(atendimentoId);
    const { control, handleSubmit, reset } = useForm<DadosMensagemAtendimento>({
        resolver: zodResolver(esquemaMensagemAtendimento),
        defaultValues: { mensagem: "", anexos: [] },
    });

    const enviar = handleSubmit((dados) => responder.mutate(dados, { onSuccess: () => reset() }));

    return (
        <form className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
            <CampoTextoLongo
                controle={control}
                nome="mensagem"
                rotulo="Sua mensagem"
                placeholder="Escreva aqui"
                maxLength={4000}
            />
            <Controller
                control={control}
                name="anexos"
                render={({ field }) => <CampoImagens valor={field.value} aoMudar={field.onChange} />}
            />

            {responder.isError ? <Aviso variante="erro">{extrairMensagemErro(responder.error)}</Aviso> : null}

            <Botao type="submit" className={styles.enviar} carregando={responder.isPending}>
                <Send size={18} aria-hidden="true" />
                Enviar
            </Botao>
        </form>
    );
}
