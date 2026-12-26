import { PermissaoAdmin, type SugestaoPost, type TipoSugestaoPost } from "@fechadin/shared";
import { ClipboardList } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { Link, useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { useDecidirSugestao, usePostsNoAr, useResumoBlog, useSugestoesBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import { confirmar } from "../../../utils/alerts";
import * as BlogUtils from "./BlogUtils";
import EstadoVazio from "./EstadoVazio";
import FaixaPublicacao from "./FaixaPublicacao";
import ListaConferencia from "./ListaConferencia";
import PreviaPost from "./PreviaPost";

type AcaoSugestao = { rotulo: string; efeito: string; destrutiva?: boolean };

const ACOES: Record<TipoSugestaoPost, AcaoSugestao> = {
    manter: { rotulo: "Manter como está", efeito: "O prazo da próxima revisão dobra, até 24 meses." },
    conferir: { rotulo: "Já conferi", efeito: "O post continua igual e o prazo de revisão recomeça." },
    atualizar: {
        rotulo: "Levar para edição",
        efeito: "O texto novo entra na edição. O site só muda se você publicar.",
    },
    juntar: {
        rotulo: "Juntar e arquivar",
        efeito: "O outro post recebe o texto novo e este sai do site, com o endereço antigo levando para ele.",
        destrutiva: true,
    },
    arquivar: { rotulo: "Arquivar", efeito: "O post sai do site e continua guardado aqui.", destrutiva: true },
};

type PropsCartaoSugestao = {
    sugestao: SugestaoPost;
    descricaoDestino: string | null;
    aoDecidir: (aceitar: boolean) => void;
    decidindo: boolean;
};

function CartaoSugestao({ sugestao, descricaoDestino, aoDecidir, decidindo }: PropsCartaoSugestao) {
    const pode = usePode();
    const [comparando, setComparando] = useState(false);
    const { rotulo, efeito } = ACOES[sugestao.tipo];

    return (
        <article className={styles.sugestao}>
            <header className={styles.topoSugestao}>
                <Carimbo {...BlogUtils.CARIMBOS_SUGESTAO[sugestao.tipo]} />
                <Link className={styles.link} to={`/blog/posts/${sugestao.post_id}`}>
                    {sugestao.post_titulo}
                </Link>
            </header>

            <p>{sugestao.motivo}</p>
            {sugestao.trecho ? <blockquote className={styles.trecho}>{sugestao.trecho}</blockquote> : null}
            {descricaoDestino ? <p className={styles.apoio}>Endereço antigo: {descricaoDestino}</p> : null}
            <ListaConferencia afirmacoes={sugestao.afirmacoes} noAr={sugestao.tipo === "conferir"} />

            {sugestao.conteudo ? (
                <div>
                    <Botao variante="texto" aria-expanded={comparando} onClick={() => setComparando(!comparando)}>
                        {comparando ? "Fechar a comparação" : "Comparar os textos"}
                    </Botao>
                    {comparando ? (
                        <div className={styles.comparacao}>
                            <section>
                                <h3>No site hoje</h3>
                                {sugestao.conteudo_atual ? <PreviaPost conteudo={sugestao.conteudo_atual} /> : null}
                            </section>
                            <section>
                                <h3>Sugestão da IA</h3>
                                <PreviaPost conteudo={sugestao.conteudo} />
                            </section>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {pode(PermissaoAdmin.BLOG_PUBLICAR) ? (
                <footer className={styles.rodapeSugestao}>
                    <small>{efeito}</small>
                    <span className={styles.acoes}>
                        <Botao variante="secundario" disabled={decidindo} onClick={() => aoDecidir(false)}>
                            Recusar
                        </Botao>
                        <Botao disabled={decidindo} onClick={() => aoDecidir(true)}>
                            {rotulo}
                        </Botao>
                    </span>
                </footer>
            ) : null}
        </article>
    );
}

export default function SugestoesBlog() {
    const navegar = useNavigate();
    const { data: sugestoes, isPending, isError, refetch } = useSugestoesBlog();
    const { data: resumo } = useResumoBlog();
    const { data: noAr } = usePostsNoAr();
    const decidir = useDecidirSugestao();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const opcoes = BlogUtils.montarOpcoesPagina(noAr?.data ?? []);
    const atrasados = resumo?.posts_atrasados ?? 0;

    const descreverDestino = ({ tipo, redirecionar_para }: SugestaoPost) => {
        if (tipo !== "juntar" && tipo !== "arquivar") {
            return null;
        }

        return redirecionar_para
            ? `leva para ${BlogUtils.descreverPagina(redirecionar_para, opcoes)}.`
            : "mostra a página não encontrada.";
    };

    const aplicar = async (sugestao: SugestaoPost, aceitar: boolean) => {
        const { rotulo, efeito, destrutiva } = ACOES[sugestao.tipo];

        if (aceitar && destrutiva) {
            const confirmado = await confirmar({
                titulo: `${rotulo}?`,
                mensagem: `"${sugestao.post_titulo}". ${efeito}`,
                textoConfirmar: rotulo,
                destrutiva,
            });

            if (!confirmado) {
                return;
            }
        }

        decidir.mutate(
            { sugestaoId: sugestao.id, aceitar },
            {
                onSuccess: () => {
                    if (aceitar && sugestao.tipo === "atualizar") {
                        void navegar(`/blog/posts/${sugestao.post_id}`);
                    }
                },
            },
        );
    };

    return (
        <div className={styles.paginaEstreita}>
            <FaixaPublicacao />

            {atrasados > 0 ? (
                <p className={styles.apoio}>
                    {atrasados === 1 ? "1 post está" : `${atrasados} posts estão`} com o prazo de revisão vencido. A IA
                    revisa até 3 a cada 60 dias.{" "}
                    <Link className={styles.link} to="/blog/posts?situacao=revisar">
                        Ver quais
                    </Link>
                </p>
            ) : null}

            {sugestoes.length === 0 ? (
                <EstadoVazio
                    icone={ClipboardList}
                    titulo="Nenhuma sugestão esperando"
                    texto="Quando o prazo de revisão de um post vence, a IA lê o texto e sugere manter, conferir, atualizar, juntar ou arquivar. Quem decide é você."
                />
            ) : (
                sugestoes.map((sugestao, posicao) => (
                    <div key={sugestao.id} className={styles.surgir} style={{ "--ordem": posicao } as CSSProperties}>
                        <CartaoSugestao
                            sugestao={sugestao}
                            descricaoDestino={descreverDestino(sugestao)}
                            decidindo={decidir.isPending}
                            aoDecidir={(aceitar) => void aplicar(sugestao, aceitar)}
                        />
                    </div>
                ))
            )}
        </div>
    );
}
