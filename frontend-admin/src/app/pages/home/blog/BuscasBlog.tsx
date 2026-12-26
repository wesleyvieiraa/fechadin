import { formatarDia, PermissaoAdmin, type TermoBusca } from "@fechadin/shared";
import { Lightbulb, Search } from "lucide-react";
import { useState } from "react";

import BotaoIcone from "../../../components/BotaoIcone";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { usePode } from "../../../queries/autenticacao.queries";
import { useBuscasBlog, useResumoBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import * as BlogUtils from "./BlogUtils";
import EstadoVazio from "./EstadoVazio";
import ModalTema from "./ModalTema";

/** O que as pessoas digitam no Google quando o site aparece; cada termo pode virar tema. */
export default function BuscasBlog() {
    const pode = usePode();
    const { data: resumo, isPending: carregandoResumo } = useResumoBlog();
    const { data: buscas, isPending, isFetching, isError, refetch } = useBuscasBlog();
    const [termoEscolhido, setTermoEscolhido] = useState<string | null>(null);

    if (isPending || carregandoResumo) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    if (buscas.termos.length === 0) {
        return resumo?.busca_configurada ? (
            <EstadoVazio
                icone={Search}
                titulo="Nenhuma busca ainda"
                texto="A leitura do Search Console roda todo dia às 6h. O Google leva de 2 a 3 dias para mostrar os números."
            />
        ) : (
            <EstadoVazio
                icone={Search}
                titulo="O Search Console não está ligado"
                texto="Falta a conta de serviço do Google no servidor. O passo a passo está em infra/CLAUDE.md."
            />
        );
    }

    const colunas: ColunaTabela<TermoBusca>[] = [
        { chave: "termo", titulo: "Busca", renderizar: ({ termo }) => <b className={styles.termo}>{termo}</b> },
        {
            chave: "impressoes",
            titulo: "Apareceu",
            alinhamento: "direita",
            renderizar: ({ impressoes }) => (
                <span className={styles.numero}>{BlogUtils.formatarNumero(impressoes)}</span>
            ),
        },
        {
            chave: "cliques",
            titulo: "Cliques",
            alinhamento: "direita",
            renderizar: ({ cliques }) => <span className={styles.numero}>{BlogUtils.formatarNumero(cliques)}</span>,
        },
        {
            chave: "posicao",
            titulo: "Posição",
            alinhamento: "direita",
            renderizar: ({ posicao }) => <span className={styles.numero}>{BlogUtils.formatarPosicao(posicao)}</span>,
        },
        ...(pode(PermissaoAdmin.BLOG_EDITAR)
            ? [
                  {
                      chave: "opcoes",
                      titulo: "Opções",
                      alinhamento: "direita" as const,
                      renderizar: ({ termo }: TermoBusca) => (
                          <BotaoIcone rotulo={`Criar tema: ${termo}`} onClick={() => setTermoEscolhido(termo)}>
                              <Lightbulb size={18} aria-hidden="true" />
                          </BotaoIcone>
                      ),
                  },
              ]
            : []),
    ];

    return (
        <>
            <Cartao
                titulo="Buscas que mostram o site"
                subtitulo={`Últimos 28 dias, lidos em ${formatarDia(buscas.sincronizado_em!)}. Muita aparição e pouco clique é um bom tema.`}
                semEspaco
            >
                <Tabela
                    legenda="Buscas no Google"
                    colunas={colunas}
                    registros={buscas.termos}
                    chaveRegistro={({ termo }) => termo}
                    carregando={isFetching}
                />
            </Cartao>

            {termoEscolhido ? (
                <ModalTema
                    sugestao={{
                        titulo: termoEscolhido.charAt(0).toUpperCase() + termoEscolhido.slice(1),
                        palavra_chave: termoEscolhido.slice(0, 100),
                    }}
                    aoSalvar={() => alertaSucesso("Tema incluído no fim da fila.")}
                    aoFechar={() => setTermoEscolhido(null)}
                />
            ) : null}
        </>
    );
}
