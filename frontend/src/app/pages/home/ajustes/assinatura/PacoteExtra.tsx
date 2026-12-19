import { formatarCentavos, PACOTE_EXTRA } from "@fechadin/shared";
import { Plus } from "lucide-react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Folha from "../../../../components/Folha";
import { useComprarPacote } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/CartaoPlanoAtual.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";

export default function PacoteExtra() {
    const comprarPacote = useComprarPacote();

    const comprar = () => {
        comprarPacote.mutate(undefined, { onSuccess: () => window.scrollTo({ top: 0, behavior: "smooth" }) });
    };

    return (
        <Folha titulo="Precisa de mais orçamentos?" ordem={3}>
            <p>
                Mais <strong>{PACOTE_EXTRA.orcamentos} orçamentos</strong> por{" "}
                <strong>{formatarCentavos(PACOTE_EXTRA.preco_centavos)}</strong>, sem mudar de plano. Eles só são usados
                quando a cota do mês acaba, e o que sobrar fica para depois.
            </p>
            {comprarPacote.isError ? <Aviso variante="erro">{extrairMensagemErro(comprarPacote.error)}</Aviso> : null}
            <Botao variante="secundario" className={styles.acao} carregando={comprarPacote.isPending} onClick={comprar}>
                {comprarPacote.isPending ? null : <Plus size={20} aria-hidden="true" />}
                Comprar pacote extra
            </Botao>
        </Folha>
    );
}
