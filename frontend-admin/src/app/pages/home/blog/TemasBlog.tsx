import { NOMES_RAMO_ATIVIDADE, PermissaoAdmin, type TemaBlog } from "@fechadin/shared";
import { ArrowDown, ArrowUp, Lightbulb, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { type CSSProperties, useState } from "react";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { useExcluirTema, useGerarPost, useOrdenarTemas, useTemasBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import { confirmar } from "../../../utils/alerts";
import EstadoVazio from "./EstadoVazio";
import ModalTema from "./ModalTema";

const descrever = ({ ramo, palavra_chave }: TemaBlog) => {
    return [ramo && NOMES_RAMO_ATIVIDADE[ramo], palavra_chave && `Busca: ${palavra_chave}`].filter(Boolean).join(" - ");
};

/** Fila de temas: o primeiro vira o post do mês. */
export default function TemasBlog() {
    const pode = usePode();
    const { data: temas, isPending, isError, refetch } = useTemasBlog();
    const [aberto, setAberto] = useState<TemaBlog | "novo" | null>(null);
    const ordenar = useOrdenarTemas();
    const gerar = useGerarPost();
    const excluir = useExcluirTema();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const podeEditar = pode(PermissaoAdmin.BLOG_EDITAR);
    const ocupado = ordenar.isPending || gerar.isPending || excluir.isPending;

    const mover = (posicao: number, destino: number) => {
        const ids = temas.map(({ id }) => id);
        const [id] = ids.splice(posicao, 1);

        ids.splice(destino, 0, id!);
        ordenar.mutate(ids);
    };

    const confirmarGeracao = async (tema: TemaBlog) => {
        const confirmado = await confirmar({
            titulo: "Escrever este post agora?",
            mensagem: "A IA leva até alguns minutos. O rascunho aparece em Posts e você recebe um aviso.",
            textoConfirmar: "Gerar agora",
        });

        if (confirmado) {
            gerar.mutate(tema.id);
        }
    };

    const confirmarExclusao = async (tema: TemaBlog) => {
        const confirmado = await confirmar({
            titulo: `Excluir "${tema.titulo}"?`,
            mensagem: "O tema sai da fila de vez.",
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            excluir.mutate(tema.id);
        }
    };

    const botaoNovo = podeEditar ? (
        <Botao onClick={() => setAberto("novo")}>
            <Plus size={18} aria-hidden="true" />
            Novo tema
        </Botao>
    ) : null;

    return (
        <div className={styles.paginaEstreita}>
            {temas.length === 0 ? (
                <EstadoVazio
                    icone={Lightbulb}
                    titulo="Nenhum tema na fila"
                    texto="Todo mês, na primeira segunda-feira, a IA escreve o rascunho do primeiro tema daqui. Sem tema, ela não escreve."
                >
                    {botaoNovo}
                </EstadoVazio>
            ) : (
                <Cartao
                    titulo="Próximos posts"
                    subtitulo="O primeiro da fila vira rascunho na primeira segunda-feira do mês, às 8h."
                    acoes={botaoNovo}
                    semEspaco
                >
                    <ol className={styles.temas}>
                        {temas.map((tema, posicao) => (
                            <li key={tema.id} className={styles.tema} style={{ "--ordem": posicao } as CSSProperties}>
                                <span className={styles.posicaoTema} aria-hidden="true">
                                    {posicao + 1}
                                </span>
                                <span className={styles.textoTema}>
                                    <b>{tema.titulo}</b>
                                    <small>{descrever(tema) || "Para todos os ramos"}</small>
                                </span>

                                {tema.gerando ? (
                                    <span className={styles.gerando} role="status">
                                        <span className={styles.pulso} aria-hidden="true" />
                                        Escrevendo
                                    </span>
                                ) : podeEditar ? (
                                    <span className={styles.opcoes}>
                                        <BotaoIcone
                                            rotulo={`Gerar agora: ${tema.titulo}`}
                                            disabled={ocupado}
                                            onClick={() => void confirmarGeracao(tema)}
                                        >
                                            <Sparkles size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                        <BotaoIcone
                                            rotulo={`Subir ${tema.titulo}`}
                                            disabled={ocupado || posicao === 0}
                                            onClick={() => mover(posicao, posicao - 1)}
                                        >
                                            <ArrowUp size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                        <BotaoIcone
                                            rotulo={`Descer ${tema.titulo}`}
                                            disabled={ocupado || posicao === temas.length - 1}
                                            onClick={() => mover(posicao, posicao + 1)}
                                        >
                                            <ArrowDown size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                        <BotaoIcone
                                            rotulo={`Editar ${tema.titulo}`}
                                            disabled={ocupado}
                                            onClick={() => setAberto(tema)}
                                        >
                                            <Pencil size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                        <BotaoIcone
                                            rotulo={`Excluir ${tema.titulo}`}
                                            variante="perigo"
                                            disabled={ocupado}
                                            onClick={() => void confirmarExclusao(tema)}
                                        >
                                            <Trash2 size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                    </span>
                                ) : null}
                            </li>
                        ))}
                    </ol>
                </Cartao>
            )}

            {aberto ? (
                <ModalTema tema={aberto === "novo" ? undefined : aberto} aoFechar={() => setAberto(null)} />
            ) : null}
        </div>
    );
}
