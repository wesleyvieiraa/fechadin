import {
    type DadosPost,
    esquemaPost,
    gerarEndereco,
    montarCaminhoPost,
    PermissaoAdmin,
    type Post,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Cartao from "../../../components/Cartao";
import { usePode } from "../../../queries/autenticacao.queries";
import { useCriarPost, useEditarPost, usePublicarPost, useResumoBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import * as BlogUtils from "./BlogUtils";
import EditorBlocos from "./EditorBlocos";
import PreviaPost from "./PreviaPost";

/** Cria um post ou, com `post`, edita o texto; publicar salva antes o que estiver na tela. */
export default function FormularioPost({ post }: { post?: Post }) {
    const navegar = useNavigate();
    const pode = usePode();
    const [vendoPrevia, setVendoPrevia] = useState(false);
    const { data: resumo } = useResumoBlog();
    const criarPost = useCriarPost();
    const editarPost = useEditarPost(post?.id ?? "");
    const publicarPost = usePublicarPost();
    const formulario = useForm<DadosPost>({
        resolver: zodResolver(esquemaPost),
        defaultValues: BlogUtils.valoresIniciaisPost(post),
    });
    const { isDirty } = formulario.formState;
    const valores = useWatch({ control: formulario.control }) as DadosPost;
    const publicado = post?.status === "publicado";
    const enderecoTravado = Boolean(post?.publicado_em);
    const salvando = criarPost.isPending || editarPost.isPending || publicarPost.isPending;

    const enviar = formulario.handleSubmit((dados) => {
        if (post) {
            editarPost.mutate(dados, {
                onSuccess: () => {
                    formulario.reset(dados);
                    alertaSucesso(publicado ? "Salvo. O site só muda quando você publicar." : "Rascunho salvo.");
                },
            });

            return;
        }

        criarPost.mutate(dados, { onSuccess: ({ id }) => navegar(`/blog/posts/${id}`, { replace: true }) });
    });

    const publicar = formulario.handleSubmit(async (dados) => {
        const conferir = post?.afirmacoes.length
            ? "Confira antes os preços, normas e regras que a IA citou de memória. "
            : "";
        const quando = resumo?.publicacao_configurada
            ? "O post entra no site em alguns minutos."
            : "O post entra no site no próximo deploy da landing.";
        const confirmado = await confirmar({
            titulo: publicado ? "Publicar as alterações?" : "Publicar este post?",
            mensagem: `${conferir}${quando}`,
            textoConfirmar: "Publicar",
        });

        if (!confirmado || !post) {
            return;
        }

        if (isDirty) {
            await editarPost.mutateAsync(dados);
            formulario.reset(dados);
        }

        await publicarPost.mutateAsync(post.id);
        alertaSucesso(resumo?.publicacao_configurada ? "Publicação pedida." : "Post publicado no próximo deploy.");
    });

    const preencherEndereco = () => {
        if (!enderecoTravado && !formulario.getValues("endereco")) {
            formulario.setValue("endereco", gerarEndereco(formulario.getValues("titulo")), { shouldDirty: true });
        }
    };

    const podePublicar = post && pode(PermissaoAdmin.BLOG_PUBLICAR) && (!publicado || post.tem_alteracoes || isDirty);

    return (
        <Cartao
            titulo={post ? "Texto" : "Novo post"}
            acoes={
                <Botao variante="secundario" onClick={() => setVendoPrevia(!vendoPrevia)}>
                    {vendoPrevia ? <Pencil size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    {vendoPrevia ? "Voltar a editar" : "Ver como fica"}
                </Botao>
            }
        >
            {vendoPrevia ? <PreviaPost conteudo={valores} /> : null}

            <form className={styles.formulario} onSubmit={enviar} noValidate hidden={vendoPrevia}>
                <div onBlur={preencherEndereco}>
                    <CampoTexto
                        controle={formulario.control}
                        nome="titulo"
                        rotulo="Título"
                        placeholder="Quanto cobrar para pintar um quarto"
                        maxLength={110}
                        textoApoio={`${valores.titulo?.length ?? 0} de 65 recomendados para caber no Google.`}
                    />
                </div>

                <div className={styles.campos}>
                    {enderecoTravado ? (
                        <p className={styles.campoFixo}>
                            <b>Endereço</b>
                            <span>{montarCaminhoPost(post!.endereco)}</span>
                            <small>Não muda depois de publicado.</small>
                        </p>
                    ) : (
                        <CampoTexto
                            controle={formulario.control}
                            nome="endereco"
                            rotulo="Endereço"
                            placeholder="quanto-cobrar-pintar-quarto"
                            maxLength={80}
                            autoComplete="off"
                            textoApoio="Só letras minúsculas, números e hífen."
                        />
                    )}
                    <CampoSelecao
                        controle={formulario.control}
                        nome="natureza"
                        rotulo="Tipo do texto"
                        opcoes={BlogUtils.OPCOES_NATUREZA}
                    />
                </div>

                <div className={styles.campos}>
                    <CampoTextoLongo
                        controle={formulario.control}
                        nome="descricao"
                        rotulo="Descrição no Google"
                        linhas={3}
                        maxLength={200}
                        textoApoio={`${valores.descricao?.length ?? 0} de 155 recomendados.`}
                    />
                    <CampoTextoLongo
                        controle={formulario.control}
                        nome="resumo"
                        rotulo="Resumo no cartão do blog"
                        linhas={3}
                        maxLength={200}
                    />
                </div>

                <EditorBlocos controle={formulario.control} />

                <div className={styles.acoes}>
                    <Botao type="submit" variante="secundario" disabled={salvando || Boolean(post && !isDirty)}>
                        {publicado ? "Salvar sem publicar" : "Salvar rascunho"}
                    </Botao>
                    {podePublicar ? (
                        <Botao carregando={salvando} onClick={() => void publicar()}>
                            {publicado ? "Publicar alterações" : "Publicar"}
                        </Botao>
                    ) : null}
                </div>
            </form>
        </Cartao>
    );
}
