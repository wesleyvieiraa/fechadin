import { PermissaoAdmin, SituacaoPublicacao } from "@fechadin/shared";
import { RefreshCw } from "lucide-react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import { usePode } from "../../../queries/autenticacao.queries";
import { usePublicarSite, useResumoBlog } from "../../../queries/blog.queries";
import styles from "../../../styles/Blog.module.css";

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
});

/** Situação do último deploy do site, com o botão de publicar de novo. */
export default function FaixaPublicacao() {
    const pode = usePode();
    const { data: resumo } = useResumoBlog();
    const publicarSite = usePublicarSite();

    if (!resumo) {
        return null;
    }

    if (!resumo.publicacao_configurada) {
        return (
            <Aviso variante="alerta">
                A publicação automática não está ligada: falta o token do GitHub no servidor. O que você publicar aqui
                entra no site no próximo deploy da landing.
            </Aviso>
        );
    }

    const publicacao = resumo.ultima_publicacao;

    if (!publicacao) {
        return null;
    }

    if (publicacao.situacao === SituacaoPublicacao.EM_ANDAMENTO) {
        return (
            <div className={styles.faixa} role="status">
                <span className={styles.pulso} aria-hidden="true" />
                Publicando o site. Leva alguns minutos e você pode sair desta tela.
            </div>
        );
    }

    const falhou = publicacao.situacao === SituacaoPublicacao.FALHOU;
    const data = FORMATO_DATA.format(new Date(publicacao.concluida_em ?? publicacao.criado_em));
    const autor = publicacao.administrador_nome ? ` por ${publicacao.administrador_nome}` : "";

    return (
        <div className={styles.faixa} data-falhou={falhou || undefined} role={falhou ? "alert" : undefined}>
            <span className={styles.textoFaixa}>
                {falhou
                    ? `O site não foi publicado em ${data}. ${publicacao.erro ?? ""}`
                    : `Site publicado em ${data}${autor}.`}
            </span>
            {falhou && pode(PermissaoAdmin.BLOG_PUBLICAR) ? (
                <Botao variante="secundario" carregando={publicarSite.isPending} onClick={() => publicarSite.mutate()}>
                    <RefreshCw size={18} aria-hidden="true" />
                    Publicar de novo
                </Botao>
            ) : null}
        </div>
    );
}
