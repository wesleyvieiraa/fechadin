import { type DadosRespostaAtendimento, esquemaRespostaAtendimento } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import { useResponderAtendimento } from "../../../queries/atendimento.queries";
import styles from "../../../styles/Atendimentos.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";

export default function FormularioResposta({ atendimentoId }: { atendimentoId: string }) {
    const responder = useResponderAtendimento(atendimentoId);
    const { control, handleSubmit, reset } = useForm<DadosRespostaAtendimento>({
        resolver: zodResolver(esquemaRespostaAtendimento),
        defaultValues: { mensagem: "" },
    });

    const enviar = handleSubmit((dados) => responder.mutate(dados, { onSuccess: () => reset() }));

    return (
        <form className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
            <CampoTextoLongo
                controle={control}
                nome="mensagem"
                rotulo="Resposta"
                textoApoio="O cliente vê na plataforma e recebe um aviso por e-mail."
                linhas={5}
                maxLength={4000}
            />

            {responder.isError ? <Aviso variante="erro">{extrairMensagemErro(responder.error)}</Aviso> : null}

            <Botao type="submit" className={styles.enviar} carregando={responder.isPending}>
                <Send size={16} aria-hidden="true" />
                Enviar resposta
            </Botao>
        </form>
    );
}
