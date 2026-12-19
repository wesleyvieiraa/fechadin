import { formatarCentavos } from "@fechadin/shared";

import Aviso from "../../../components/Aviso";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePainel } from "../../../queries/orcamento.queries";
import styles from "../../../styles/MetricasMes.module.css";
import * as Utils from "../../../utils/Utils";
import CartaoMetrica from "./CartaoMetrica";
import * as PainelUtils from "./PainelUtils";

/** As três métricas do mês: uma folha só no celular, três cartões no computador. */
export default function MetricasMes({ agora }: { agora: Date }) {
    const { data: painel, isError, refetch } = usePainel();

    if (isError && !painel) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const nomeMes = Utils.formatarNomeMes(agora);
    const fechado = painel && PainelUtils.descreverFechado(painel, agora);

    return (
        <section className={styles.resumo} aria-label={`Resumo de ${nomeMes}`} aria-busy={!painel}>
            <div className={`${styles.metricas} ds-entrada`}>
                <p className={styles.mes}>{nomeMes}</p>

                <CartaoMetrica
                    titulo="Fechado no mês"
                    valor={painel && formatarCentavos(painel.fechado_centavos)}
                    apoio={fechado?.texto}
                    subiu={fechado?.subiu}
                    dinheiro
                />
                <CartaoMetrica
                    titulo="Taxa de fechamento"
                    valor={painel && (painel.taxa_fechamento === null ? "-" : `${painel.taxa_fechamento}%`)}
                    apoio={painel && PainelUtils.descreverTaxa(painel)}
                />
                <CartaoMetrica
                    titulo="Enviados no mês"
                    valor={painel?.total_enviados.toLocaleString("pt-BR")}
                    apoio={painel && PainelUtils.descreverEnviados(painel)}
                />
            </div>

            {painel && !painel.tem_link_aprovacao ? (
                <Aviso>Estes números contam envios e aprovações pelo link, que seu plano não inclui.</Aviso>
            ) : null}
        </section>
    );
}
