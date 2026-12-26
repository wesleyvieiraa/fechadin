import {
    type DadosPrazoRevisao,
    esquemaPrazoRevisao,
    extrairDiaBrasilia,
    PermissaoAdmin,
    type Post,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoTexto from "../../../components/CampoTexto";
import Cartao from "../../../components/Cartao";
import ListaDados from "../../../components/ListaDados";
import { usePode } from "../../../queries/autenticacao.queries";
import { useDefinirPrazo, useResumoBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import * as BlogUtils from "./BlogUtils";

/** Números do Google e prazo da próxima revisão do post publicado. */
export default function PrazoRevisao({ post }: { post: Post }) {
    const pode = usePode();
    const { data: resumo } = useResumoBlog();
    const definirPrazo = useDefinirPrazo(post.id);
    const formulario = useForm<DadosPrazoRevisao>({
        resolver: zodResolver(esquemaPrazoRevisao),
        values: { revisar_em: post.revisar_em ?? "" },
    });
    const enviar = formulario.handleSubmit(({ revisar_em }) => definirPrazo.mutate(revisar_em));
    const atrasado = BlogUtils.estaAtrasado(post, extrairDiaBrasilia(new Date()));
    const { cliques, impressoes, posicao } = post.acessos;

    return (
        <Cartao titulo="Desempenho e revisão">
            <div className={styles.formulario}>
                {resumo?.busca_configurada ? (
                    <ListaDados
                        dados={[
                            { rotulo: "Cliques no Google, 90 dias", valor: BlogUtils.formatarNumero(cliques) },
                            { rotulo: "Vezes que apareceu", valor: BlogUtils.formatarNumero(impressoes) },
                            { rotulo: "Posição média", valor: BlogUtils.formatarPosicao(posicao) },
                        ]}
                    />
                ) : null}

                {pode(PermissaoAdmin.BLOG_EDITAR) ? (
                    <form className={styles.linhaPrazo} onSubmit={enviar} noValidate>
                        <CampoTexto
                            controle={formulario.control}
                            nome="revisar_em"
                            rotulo="Revisar em"
                            tipo="date"
                            textoApoio={
                                atrasado
                                    ? "Prazo vencido. A IA revisa até 3 posts a cada 60 dias."
                                    : "Nessa data o post entra na fila de revisão da IA."
                            }
                        />
                        <Botao
                            type="submit"
                            variante="secundario"
                            disabled={!formulario.formState.isDirty}
                            carregando={definirPrazo.isPending}
                        >
                            Salvar prazo
                        </Botao>
                    </form>
                ) : (
                    <ListaDados dados={[{ rotulo: "Revisar em", valor: BlogUtils.formatarPrazo(post.revisar_em) }]} />
                )}
            </div>
        </Cartao>
    );
}
