import { escolherCorTexto, formatarNumeroOrcamento, SituacaoLink } from "@fechadin/shared";
import { isAxiosError } from "axios";
import { useEffect } from "react";
import { useLocation, useParams } from "react-router";

import Aviso from "../../components/Aviso";
import Carregando from "../../components/Carregando";
import ErroCarregamento from "../../components/ErroCarregamento";
import { useOrcamentoPublico, useRegistrarVisita } from "../../queries/orcamento-publico.queries";
import styles from "../../styles/OrcamentoPublicoPage.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import { ANCORA_PREVIA } from "../../utils/Constants";
import CabecalhoEmpresa from "./CabecalhoEmpresa";
import CartaoContato from "./CartaoContato";
import ConteudoOrcamento from "./ConteudoOrcamento";
import LinkIndisponivel from "./LinkIndisponivel";
import RespostaCliente from "./RespostaCliente";

/** Página que o cliente da empresa abre pelo link, sem login. */
export default function OrcamentoPublicoPage() {
    const { token = "" } = useParams();
    const previa = useLocation().hash === ANCORA_PREVIA;
    const { data: orcamento, isPending, error, refetch } = useOrcamentoPublico(token);
    const disponivel = orcamento?.situacao === SituacaoLink.DISPONIVEL ? orcamento : null;
    const titulo =
        disponivel &&
        `Orçamento ${formatarNumeroOrcamento(disponivel.conteudo.numero)} - ${disponivel.conteudo.empresa.nome}`;

    useRegistrarVisita(token, Boolean(disponivel) && !previa);

    useEffect(() => {
        if (titulo) {
            document.title = titulo;
        }
    }, [titulo]);

    if (isPending) {
        return <Carregando />;
    }

    if (!orcamento) {
        return (
            <main className={styles.erro}>
                <ErroCarregamento
                    titulo="Não foi possível abrir o orçamento"
                    mensagem={isAxiosError(error) && error.response ? extrairMensagemErro(error) : undefined}
                    aoTentarNovamente={() => void refetch()}
                />
            </main>
        );
    }

    if (orcamento.situacao !== SituacaoLink.DISPONIVEL) {
        return <LinkIndisponivel situacao={orcamento.situacao} empresa={orcamento.empresa} />;
    }

    const { conteudo, aparencia } = orcamento;
    const cores = {
        "--cor-marca": aparencia.cor_principal,
        "--cor-sobre-marca": escolherCorTexto(aparencia.cor_principal),
    };

    return (
        <div className={styles.pagina} style={cores}>
            <CabecalhoEmpresa conteudo={conteudo} logoUrl={aparencia.logo_url} />
            <main className={styles.centro}>
                {previa ? (
                    <Aviso>
                        Prévia: é assim que seu cliente vê. Esta visita não conta e os botões ficam desligados.
                    </Aviso>
                ) : null}
                <ConteudoOrcamento conteudo={conteudo} />
                <CartaoContato
                    conteudo={conteudo}
                    pdfUrl={orcamento.pdf_url}
                    pdfCelularUrl={orcamento.pdf_celular_url}
                />
                <RespostaCliente token={token} orcamento={orcamento} previa={previa} />
                {orcamento.com_marca_dagua ? <p className={styles.assinatura}>Orçamento enviado com FechaDin</p> : null}
            </main>
        </div>
    );
}
