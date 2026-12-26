import { type DadosArquivamentoPost, esquemaArquivamentoPost, montarCaminhoPost, type Post } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import Modal from "../../../components/Modal";
import { useArquivarPost, usePostsNoAr } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import * as BlogUtils from "./BlogUtils";

/** Tira o post do site e escolhe para onde vai quem abrir o endereço antigo. */
export default function ModalArquivar({ post, aoFechar }: { post: Post; aoFechar: () => void }) {
    const { data: posts } = usePostsNoAr();
    const arquivarPost = useArquivarPost(post.id);
    const formulario = useForm<DadosArquivamentoPost>({
        resolver: zodResolver(esquemaArquivamentoPost),
        defaultValues: { redirecionar_para: null },
    });
    const enviar = formulario.handleSubmit(({ redirecionar_para }) =>
        arquivarPost.mutate(redirecionar_para, { onSuccess: aoFechar }),
    );
    const caminho = montarCaminhoPost(post.endereco);
    // A página inicial não é destino: o Google trata esse redirecionamento como página que não existe.
    const opcoes = BlogUtils.montarOpcoesPagina(posts?.data ?? []).filter(
        ({ valor }) => valor !== "/" && valor !== caminho,
    );

    return (
        <Modal
            titulo="Arquivar post"
            aoFechar={aoFechar}
            rodape={
                <>
                    <Botao variante="secundario" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao variante="perigo" carregando={arquivarPost.isPending} onClick={() => void enviar()}>
                        Arquivar
                    </Botao>
                </>
            }
        >
            <div className={styles.formulario}>
                <p>O post sai do site e da busca, mas continua guardado aqui e pode voltar.</p>

                {post.citado_por.length > 0 ? (
                    <Aviso variante="alerta">
                        {post.citado_por.map(({ titulo }) => `"${titulo}"`).join(", ")} tem link para este post. Escolha
                        para onde mandar quem clicar.
                    </Aviso>
                ) : null}

                <CampoSelecao
                    controle={formulario.control}
                    nome="redirecionar_para"
                    rotulo="Quem abrir o endereço antigo vai para"
                    opcoes={opcoes}
                    textoVazio="Página não encontrada (404)"
                    permitirVazio
                />
            </div>
        </Modal>
    );
}
