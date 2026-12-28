import {
    type DadosTarefaIa,
    esquemaTarefaIa,
    type ModeloIa,
    NOMES_TAREFA_IA,
    TarefaIa,
    type TarefaIaConfigurada,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import CampoSelecao from "../../../components/CampoSelecao";
import { useSalvarTarefaIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import ModalAcao from "../empresas/ModalAcao";
import * as IaUtils from "./IaUtils";

type PropsModalTarefaIa = {
    tarefa: TarefaIaConfigurada;
    modelos: ModeloIa[];
    aoFechar: () => void;
};

export default function ModalTarefaIa({ tarefa, modelos, aoFechar }: PropsModalTarefaIa) {
    const salvarTarefa = useSalvarTarefaIa(tarefa.tarefa);
    const opcoes = IaUtils.listarOpcoesModelo(modelos, tarefa.tarefa);
    const usaSoOpenai = IaUtils.usaSoOpenai(tarefa.tarefa);

    const formulario = useForm<DadosTarefaIa>({
        resolver: zodResolver(esquemaTarefaIa),
        defaultValues: IaUtils.valoresIniciaisTarefa(tarefa),
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarTarefa.mutate(dados, {
            onSuccess: () => {
                aoFechar();
                alertaSucesso(`${NOMES_TAREFA_IA[tarefa.tarefa]}: configuração salva.`);
            },
        });
    });

    return (
        <ModalAcao
            titulo={NOMES_TAREFA_IA[tarefa.tarefa]}
            textoConfirmar="Salvar tarefa"
            carregando={salvarTarefa.isPending}
            erro={salvarTarefa.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <fieldset className={styles.grupoPrecos}>
                <legend>Cadeia de modelos, na ordem em que são tentados</legend>
                <CampoSelecao
                    controle={formulario.control}
                    nome="modelo_primario_id"
                    rotulo="Primário"
                    opcoes={opcoes}
                />
                <CampoSelecao
                    controle={formulario.control}
                    nome="modelo_fallback_1_id"
                    rotulo="Fallback 1"
                    opcoes={opcoes}
                    textoVazio="Nenhum"
                    permitirVazio
                />
                <CampoSelecao
                    controle={formulario.control}
                    nome="modelo_fallback_2_id"
                    rotulo="Fallback 2"
                    opcoes={opcoes}
                    textoVazio="Nenhum"
                    permitirVazio
                />
            </fieldset>

            <div className={styles.camposDuplos}>
                {usaSoOpenai ? null : (
                    <CampoNumero
                        controle={formulario.control}
                        nome="maximo_tokens"
                        rotulo="Máximo de tokens na resposta"
                    />
                )}
                <CampoNumero
                    controle={formulario.control}
                    nome="tempo_limite_ms"
                    rotulo="Tempo limite (ms)"
                    textoApoio="Por tentativa. 60.000 ms = 1 minuto."
                />
            </div>

            {tarefa.tarefa === TarefaIa.TRANSCRICAO ? (
                <p className={styles.notaCampo}>Só a OpenAI transcreve áudio.</p>
            ) : null}
            {tarefa.tarefa === TarefaIa.EMBEDDING ? (
                <p className={styles.notaCampo}>
                    Só a OpenAI gera embeddings. Trocar o primário refaz a busca de todas as empresas em até uma hora.
                </p>
            ) : null}
        </ModalAcao>
    );
}
