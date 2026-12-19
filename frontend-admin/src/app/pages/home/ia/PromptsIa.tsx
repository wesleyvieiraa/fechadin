import {
    type DadosPromptIa,
    esquemaPromptIa,
    NOMES_TAREFA_IA,
    PermissaoAdmin,
    type PromptIa,
    TarefaIa,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { useAtivarPromptIa, useCriarPromptIa, usePromptsIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import { formatarDataHora } from "../../../utils/Utils";

const TAREFAS = Object.values(TarefaIa);

function NovaVersao({ tarefa, textoBase, aoFechar }: { tarefa: TarefaIa; textoBase: string; aoFechar: () => void }) {
    const criarPrompt = useCriarPromptIa(tarefa);

    const formulario = useForm<DadosPromptIa>({
        resolver: zodResolver(esquemaPromptIa),
        defaultValues: { texto: textoBase },
    });

    const enviar = formulario.handleSubmit((dados) => {
        criarPrompt.mutate(dados, {
            onSuccess: (prompts) => {
                aoFechar();
                alertaSucesso(`Versão ${prompts[0]!.versao} criada. Ela ainda não está em uso.`);
            },
        });
    });

    return (
        <Cartao titulo="Nova versão" subtitulo="Parte do texto da versão em uso.">
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                <Aviso variante="alerta">
                    A versão nova não entra em uso sozinha. Rode os evals com ela e, se o acerto se mantiver, use o
                    botão "Usar esta versão".
                </Aviso>
                <CampoTextoLongo
                    controle={formulario.control}
                    nome="texto"
                    rotulo="Instruções"
                    linhas={18}
                    maxLength={50_000}
                    monoespacado
                />
                <div className={styles.acoesFormulario}>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao type="submit" carregando={criarPrompt.isPending}>
                        Criar versão
                    </Botao>
                </div>
            </form>
        </Cartao>
    );
}

function Versao({ prompt, tarefa, podeEditar }: { prompt: PromptIa; tarefa: TarefaIa; podeEditar: boolean }) {
    const ativarPrompt = useAtivarPromptIa(tarefa);

    const ativar = async () => {
        const confirmado = await confirmar({
            titulo: `Usar a versão ${prompt.versao}?`,
            mensagem: `${NOMES_TAREFA_IA[tarefa]} passa a usar este texto em até 1 minuto, em todos os clientes.`,
            textoConfirmar: "Usar esta versão",
        });

        if (confirmado) {
            ativarPrompt.mutate(prompt.versao, {
                onSuccess: () => alertaSucesso(`Versão ${prompt.versao} em uso.`),
            });
        }
    };

    return (
        <li className={styles.versao}>
            <details open={prompt.ativo}>
                <summary>
                    <b>Versão {prompt.versao}</b>
                    {prompt.ativo ? <Carimbo rotulo="Em uso" variante="sucesso" /> : null}
                    <span className={styles.data}>{formatarDataHora(prompt.criado_em)}</span>
                </summary>
                <pre className={styles.textoPrompt}>{prompt.texto}</pre>
            </details>
            {podeEditar && !prompt.ativo ? (
                <Botao variante="texto" carregando={ativarPrompt.isPending} onClick={() => void ativar()}>
                    Usar esta versão
                </Botao>
            ) : null}
        </li>
    );
}

export default function PromptsIa() {
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const tarefaPedida = parametros.get("tarefa") as TarefaIa | null;
    const tarefa = tarefaPedida && TAREFAS.includes(tarefaPedida) ? tarefaPedida : TarefaIa.EXTRACAO_ORCAMENTO;
    const [criando, setCriando] = useState(false);
    const { data: prompts, isPending, isError, refetch } = usePromptsIa(tarefa);

    const podeEditar = pode(PermissaoAdmin.IA_EDITAR);
    const emUso = prompts?.find((prompt) => prompt.ativo);

    const escolherTarefa = (escolhida: TarefaIa) => {
        setCriando(false);
        setParametros({ tarefa: escolhida }, { replace: true });
    };

    const renderizarConteudo = () => {
        if (isPending) {
            return <Carregando />;
        }

        if (isError) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        return (
            <>
                {criando ? (
                    <NovaVersao
                        key={tarefa}
                        tarefa={tarefa}
                        textoBase={emUso?.texto ?? ""}
                        aoFechar={() => setCriando(false)}
                    />
                ) : null}

                <Cartao
                    titulo={`Versões de ${NOMES_TAREFA_IA[tarefa]}`}
                    subtitulo="Cada versão é imutável: mudar o texto é criar outra."
                    acoes={
                        podeEditar && !criando ? (
                            <Botao onClick={() => setCriando(true)}>
                                <Plus size={18} aria-hidden="true" />
                                Nova versão
                            </Botao>
                        ) : null
                    }
                    semEspaco
                >
                    <ol className={styles.versoes}>
                        {prompts.map((prompt) => (
                            <Versao key={prompt.versao} prompt={prompt} tarefa={tarefa} podeEditar={podeEditar} />
                        ))}
                    </ol>
                </Cartao>
            </>
        );
    };

    return (
        <div className={styles.pagina}>
            <div className={styles.filtros} role="tablist" aria-label="Tarefa">
                {TAREFAS.map((opcao) => (
                    <button
                        key={opcao}
                        type="button"
                        role="tab"
                        aria-selected={opcao === tarefa}
                        className={styles.filtro}
                        onClick={() => escolherTarefa(opcao)}
                    >
                        {NOMES_TAREFA_IA[opcao]}
                    </button>
                ))}
            </div>

            {renderizarConteudo()}
        </div>
    );
}
