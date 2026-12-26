import {
    extrairDiaBrasilia,
    type FiltrosPosts,
    montarCaminhoPost,
    PermissaoAdmin,
    type PostResumo,
} from "@fechadin/shared";
import { Eye, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaPosts, useResumoBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import * as BlogUtils from "./BlogUtils";
import FaixaPublicacao from "./FaixaPublicacao";

type Ordenacao = Pick<FiltrosPosts, "ordenar_por" | "direcao">;

const COLUNAS_ORDENAVEIS: FiltrosPosts["ordenar_por"][] = ["titulo", "cliques", "revisar_em"];

export default function ListaPosts() {
    const navegar = useNavigate();
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const situacao = BlogUtils.lerSituacao(parametros.get("situacao"));
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [ordenacao, setOrdenacao] = useState<Ordenacao>({ ordenar_por: "atualizado_em", direcao: "desc" });
    const buscaEstavel = useDebounce(busca.trim());
    const { data: resumo } = useResumoBlog();
    const { data, isPending, isFetching, isError, refetch } = useListaPosts({
        ...pagina,
        ...ordenacao,
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const hoje = extrairDiaBrasilia(new Date());
    const podeEditar = pode(PermissaoAdmin.BLOG_EDITAR);

    const colunas: ColunaTabela<PostResumo>[] = [
        {
            chave: "titulo",
            titulo: "Post",
            ordenavel: true,
            renderizar: (post) => (
                <span className={styles.nomePost}>
                    <Link className={styles.link} to={`/blog/posts/${post.id}`}>
                        {post.titulo}
                    </Link>
                    <small>{montarCaminhoPost(post.endereco)}</small>
                </span>
            ),
        },
        {
            chave: "situacao",
            titulo: "Situação",
            renderizar: (post) => (
                <span className={styles.carimbos}>
                    <Carimbo {...BlogUtils.CARIMBOS_STATUS[post.status]} />
                    {post.tem_alteracoes ? <Carimbo rotulo="Alterado" variante="alerta" /> : null}
                </span>
            ),
        },
        ...(resumo?.busca_configurada
            ? [
                  {
                      chave: "cliques",
                      titulo: "Google, 90 dias",
                      ordenavel: true,
                      alinhamento: "direita" as const,
                      renderizar: ({ acessos }: PostResumo) => (
                          <span className={styles.numero}>
                              {BlogUtils.formatarNumero(acessos.cliques)} cliques
                              <br />
                              <small>{BlogUtils.formatarNumero(acessos.impressoes)} impressões</small>
                          </span>
                      ),
                  },
              ]
            : []),
        {
            chave: "revisar_em",
            titulo: "Revisar em",
            ordenavel: true,
            renderizar: (post) => (
                <span className={BlogUtils.estaAtrasado(post, hoje) ? styles.atrasado : styles.numero}>
                    {BlogUtils.formatarPrazo(post.revisar_em)}
                </span>
            ),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (post) => (
                <BotaoIcone
                    rotulo={`${podeEditar ? "Editar" : "Ver"} ${post.titulo}`}
                    onClick={() => navegar(`/blog/posts/${post.id}`)}
                >
                    {podeEditar ? <Pencil size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </BotaoIcone>
            ),
        },
    ];

    const vazio = situacao === "todas" ? "Nenhum post ainda. Escreva o primeiro." : "Nenhum post nesta situação.";

    return (
        <div className={styles.pagina}>
            <FaixaPublicacao />

            <FiltroSituacao
                rotulo="Situação do post"
                opcoes={BlogUtils.OPCOES_SITUACAO}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={(valor) => {
                    setParametros(valor === "todas" ? {} : { situacao: valor });
                    setPagina({ ...pagina, page: 1 });
                }}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Posts do blog"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(post) => post.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhum post com esse título ou endereço." : vazio}
                    busca={busca}
                    ordenacao={{ coluna: ordenacao.ordenar_por, direcao: ordenacao.direcao }}
                    acoesCabecalho={
                        podeEditar ? (
                            <Botao onClick={() => navegar("/blog/posts/novo")}>
                                <Plus size={18} aria-hidden="true" />
                                Novo post
                            </Botao>
                        ) : null
                    }
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={({ coluna, direcao }) => {
                        const ordenarPor = COLUNAS_ORDENAVEIS.find((chave) => chave === coluna) ?? "atualizado_em";

                        setOrdenacao({ ordenar_por: ordenarPor, direcao });
                    }}
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>
        </div>
    );
}
