import { PermissaoAdmin, StatusPost } from "@fechadin/shared";
import { Archive, ArchiveRestore, ExternalLink, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Carimbo from "../../../components/Carimbo";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import LinkVoltar from "../../../components/LinkVoltar";
import { usePode } from "../../../queries/autenticacao.queries";
import {
    useDesarquivarPost,
    useDescartarAlteracoes,
    useExcluirPost,
    usePost,
    usePostsNoAr,
} from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import { confirmar, extrairMensagemErro } from "../../../utils/alerts";
import * as BlogUtils from "./BlogUtils";
import FaixaPublicacao from "./FaixaPublicacao";
import FormularioPost from "./FormularioPost";
import ListaConferencia from "./ListaConferencia";
import ModalArquivar from "./ModalArquivar";
import PrazoRevisao from "./PrazoRevisao";
import PreviaPost from "./PreviaPost";

export default function DetalhePost() {
    const { postId = "" } = useParams();
    const navegar = useNavigate();
    const pode = usePode();
    const [arquivando, setArquivando] = useState(false);
    const { data: post, isPending, isError, error, refetch } = usePost(postId);
    const { data: noAr } = usePostsNoAr();
    const descartar = useDescartarAlteracoes();
    const desarquivar = useDesarquivarPost();
    const excluir = useExcluirPost();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    const publicado = post.status === StatusPost.PUBLICADO;
    const arquivado = post.status === StatusPost.ARQUIVADO;
    const podeEditar = pode(PermissaoAdmin.BLOG_EDITAR);
    const podePublicar = pode(PermissaoAdmin.BLOG_PUBLICAR);

    const confirmarDescarte = async () => {
        const confirmado = await confirmar({
            titulo: "Descartar as alterações?",
            mensagem: "O texto volta a ser o que está no site. O que você mudou depois da última publicação se perde.",
            textoConfirmar: "Descartar",
            destrutiva: true,
        });

        if (confirmado) {
            descartar.mutate(post.id);
        }
    };

    const confirmarExclusao = async () => {
        const confirmado = await confirmar({
            titulo: "Excluir este rascunho?",
            mensagem: `"${post.titulo}" some de vez. Se ele veio de um tema, o tema volta para a fila.`,
            textoConfirmar: "Excluir",
            destrutiva: true,
        });

        if (confirmado) {
            excluir.mutate(post.id, { onSuccess: () => navegar("/blog/posts") });
        }
    };

    return (
        <div className={styles.paginaEstreita}>
            <header className={styles.topo}>
                <LinkVoltar para="/blog/posts" rotulo="Voltar para os posts" />
                <h2 className={styles.titulo}>{post.titulo}</h2>
                <Carimbo {...BlogUtils.CARIMBOS_STATUS[post.status]} />
                {post.tem_alteracoes ? <Carimbo rotulo="Alterado" variante="alerta" /> : null}
            </header>

            <div className={styles.acoesTopo}>
                {publicado ? (
                    <a
                        className={styles.botaoLink}
                        href={BlogUtils.montarUrlPost(post)}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <ExternalLink size={18} aria-hidden="true" />
                        Ver no site
                    </a>
                ) : null}
                {post.tem_alteracoes && podeEditar ? (
                    <Botao
                        variante="secundario"
                        carregando={descartar.isPending}
                        onClick={() => void confirmarDescarte()}
                    >
                        <Undo2 size={18} aria-hidden="true" />
                        Descartar alterações
                    </Botao>
                ) : null}
                {publicado && podePublicar ? (
                    <Botao variante="perigo" onClick={() => setArquivando(true)}>
                        <Archive size={18} aria-hidden="true" />
                        Arquivar
                    </Botao>
                ) : null}
                {arquivado && podePublicar ? (
                    <Botao
                        variante="secundario"
                        carregando={desarquivar.isPending}
                        onClick={() => desarquivar.mutate(post.id)}
                    >
                        <ArchiveRestore size={18} aria-hidden="true" />
                        Trazer de volta
                    </Botao>
                ) : null}
                {!post.publicado_em && podeEditar ? (
                    <Botao variante="perigo" carregando={excluir.isPending} onClick={() => void confirmarExclusao()}>
                        <Trash2 size={18} aria-hidden="true" />
                        Excluir
                    </Botao>
                ) : null}
            </div>

            <FaixaPublicacao />

            {post.sugestao ? (
                <Aviso>
                    A IA revisou este post e deixou uma sugestão.{" "}
                    <Link className={styles.link} to="/blog/sugestoes">
                        Ver a sugestão
                    </Link>
                </Aviso>
            ) : null}

            {arquivado ? (
                <Aviso>
                    {post.redirecionar_para
                        ? `Fora do site. Quem abre o endereço antigo vai para: ${BlogUtils.descreverPagina(
                              post.redirecionar_para,
                              BlogUtils.montarOpcoesPagina(noAr?.data ?? []),
                          )}.`
                        : "Fora do site. O endereço antigo mostra a página não encontrada."}
                </Aviso>
            ) : null}

            <ListaConferencia afirmacoes={post.afirmacoes} />

            {/* A chave recria o formulário quando o texto muda por fora dele: sugestão aceita ou alteração descartada. */}
            {podeEditar && !arquivado ? (
                <FormularioPost key={JSON.stringify(post.conteudo)} post={post} />
            ) : (
                <Cartao titulo="Texto">
                    <PreviaPost conteudo={post.conteudo} />
                </Cartao>
            )}

            {publicado ? <PrazoRevisao post={post} /> : null}

            {arquivando ? <ModalArquivar post={post} aoFechar={() => setArquivando(false)} /> : null}
        </div>
    );
}
