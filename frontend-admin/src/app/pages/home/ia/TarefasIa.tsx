import {
    type ModeloIa,
    NOMES_PROVEDOR_IA,
    NOMES_TAREFA_IA,
    PermissaoAdmin,
    TarefaIa,
    type TarefaIaConfigurada,
} from "@fechadin/shared";
import { FileText, Pencil } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import ListaDados from "../../../components/ListaDados";
import { usePode } from "../../../queries/autenticacao.queries";
import { useModelosIa, useTarefasIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import * as IaUtils from "./IaUtils";
import ModalTarefaIa from "./ModalTarefaIa";

const descreverLimites = (tarefa: TarefaIaConfigurada) => [
    ...(tarefa.tarefa === TarefaIa.TRANSCRICAO
        ? []
        : [{ rotulo: "Máximo de tokens", valor: IaUtils.formatarInteiro(tarefa.maximo_tokens) }]),
    { rotulo: "Tempo limite", valor: `${IaUtils.formatarInteiro(tarefa.tempo_limite_ms / 1000)} s por tentativa` },
];

function CadeiaModelos({ tarefa, modelos }: { tarefa: TarefaIaConfigurada; modelos: ModeloIa[] }) {
    const ids = [tarefa.modelo_primario_id, tarefa.modelo_fallback_1_id, tarefa.modelo_fallback_2_id];

    return (
        <ol className={styles.cadeia}>
            {ids.map((modeloId, posicao) => {
                const modelo = modelos.find((item) => item.id === modeloId);

                return (
                    <li key={IaUtils.POSICOES_CADEIA[posicao]} className={modelo ? undefined : styles.elovazio}>
                        <span className={styles.posicao}>{IaUtils.POSICOES_CADEIA[posicao]}</span>
                        {modelo ? (
                            <span className={styles.elo}>
                                <b>{modelo.modelo}</b>
                                <small>{NOMES_PROVEDOR_IA[modelo.provedor]}</small>
                                {modelo.ativo ? null : <Carimbo rotulo="Inativo - pulado" variante="alerta" />}
                            </span>
                        ) : (
                            <span className={styles.elo}>
                                <small>Nenhum</small>
                            </span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

export default function TarefasIa() {
    const pode = usePode();
    const tarefas = useTarefasIa();
    const modelos = useModelosIa();
    const [editando, setEditando] = useState<TarefaIaConfigurada | null>(null);

    if (tarefas.isPending || modelos.isPending) {
        return <Carregando />;
    }

    if (tarefas.isError || modelos.isError) {
        return (
            <ErroCarregamento
                aoTentarNovamente={() => {
                    void tarefas.refetch();
                    void modelos.refetch();
                }}
            />
        );
    }

    const podeEditar = pode(PermissaoAdmin.IA_EDITAR);

    return (
        <>
            <div className={styles.grade}>
                {tarefas.data.map((tarefa, ordem) => (
                    <div key={tarefa.tarefa} className={styles.entrada} style={{ "--ordem": ordem } as never}>
                        <Cartao
                            titulo={NOMES_TAREFA_IA[tarefa.tarefa]}
                            subtitulo={`Prompt na versão ${tarefa.prompt_versao}`}
                            acoes={
                                <>
                                    <Link
                                        className={styles.linkDiscreto}
                                        to={`/ia/prompts?tarefa=${tarefa.tarefa}`}
                                        aria-label={`Ver o prompt de ${NOMES_TAREFA_IA[tarefa.tarefa]}`}
                                    >
                                        <FileText size={18} aria-hidden="true" />
                                        Prompt
                                    </Link>
                                    {podeEditar ? (
                                        <Botao variante="secundario" onClick={() => setEditando(tarefa)}>
                                            <Pencil size={16} aria-hidden="true" />
                                            Editar
                                        </Botao>
                                    ) : null}
                                </>
                            }
                        >
                            <div className={styles.corpoTarefa}>
                                <CadeiaModelos tarefa={tarefa} modelos={modelos.data} />
                                <ListaDados dados={descreverLimites(tarefa)} />
                            </div>
                        </Cartao>
                    </div>
                ))}
            </div>

            {editando ? (
                <ModalTarefaIa tarefa={editando} modelos={modelos.data} aoFechar={() => setEditando(null)} />
            ) : null}
        </>
    );
}
