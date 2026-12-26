import { type FormEventHandler, type ReactNode, useEffect, useRef } from "react";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import LinkVoltar from "../../components/LinkVoltar";
import BotaoTema from "../../components/BotaoTema";
import { useUsuarioLogado } from "../../queries/autenticacao.queries";
import AcessoExcluirConta from "../home/ajustes/AcessoExcluirConta";
import MolduraAjuste from "./MolduraAjuste";
import styles from "../../styles/Assistente.module.css";

const TOTAL_PASSOS = 3;

type PropsMolduraPasso = {
    passo: 1 | 2 | 3;
    /** Troca o progresso pelo topo de página, para editar depois do assistente. */
    emAjustes?: boolean;
    titulo: string;
    textoApoio: string;
    /** Sem ela, o passo não mostra a seta de voltar. */
    urlVoltar?: string;
    textoBotao?: string;
    mensagemErro?: string;
    carregando: boolean;
    aoEnviar: FormEventHandler;
    aoPular: () => void;
    children: ReactNode;
};

/** Cabeçalho com o progresso, formulário do passo os botões de continuar e de deixar para depois e, com o assistente pendente, a exclusão da conta. */
export default function MolduraPasso({
    passo,
    emAjustes = false,
    titulo,
    textoApoio,
    urlVoltar,
    textoBotao = "Continuar",
    mensagemErro,
    carregando,
    aoEnviar,
    aoPular,
    children,
}: PropsMolduraPasso) {
    const { data: usuario } = useUsuarioLogado();
    const referenciaTitulo = useRef<HTMLHeadingElement>(null);

    /** Cada passo abre no topo da tela, com o foco no título para o leitor de tela anunciar a troca. */
    useEffect(() => {
        window.scrollTo(0, 0);
        referenciaTitulo.current?.focus({ preventScroll: true });
    }, []);

    if (emAjustes) {
        return (
            <MolduraAjuste passo={passo} mensagemErro={mensagemErro} carregando={carregando} aoEnviar={aoEnviar}>
                {children}
            </MolduraAjuste>
        );
    }

    return (
        <main className={styles.pagina}>
            <header className={styles.cabecalho}>
                <div className={styles.navegacao}>
                    {urlVoltar ? <LinkVoltar para={urlVoltar} className={styles.voltar} /> : null}
                    <span className={styles.contagem}>
                        Passo {passo} de {TOTAL_PASSOS}
                    </span>
                    <span className={styles.tema}>
                        <BotaoTema />
                    </span>
                </div>

                <div className={styles.progresso} aria-hidden="true">
                    {Array.from({ length: TOTAL_PASSOS }, (_, i) => (
                        <span key={i} className={i < passo ? styles.etapaFeita : styles.etapa} />
                    ))}
                </div>

                <h1 ref={referenciaTitulo} tabIndex={-1}>
                    {titulo}
                </h1>
                <p>{textoApoio}</p>
            </header>

            <form className={styles.formulario} onSubmit={aoEnviar} noValidate>
                {children}

                {mensagemErro ? <Aviso variante="erro">{mensagemErro}</Aviso> : null}

                <div className={styles.acoes}>
                    <Botao type="submit" carregando={carregando}>
                        {textoBotao}
                    </Botao>
                    <Botao variante="texto" disabled={carregando} onClick={aoPular}>
                        Fazer isso depois
                    </Botao>
                </div>
            </form>

            {usuario?.assistente_pendente ? <AcessoExcluirConta usuario={usuario} /> : null}
        </main>
    );
}
