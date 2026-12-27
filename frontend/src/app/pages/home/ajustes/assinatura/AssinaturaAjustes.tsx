import type { Fatura } from "@fechadin/shared";
import { useState } from "react";

import Carregando from "../../../../components/Carregando";
import ErroCarregamento from "../../../../components/ErroCarregamento";
import TopoPagina from "../../../../components/TopoPagina";
import { useAssinatura, usePlanos } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/AssinaturaAjustes.module.css";
import * as AssinaturaUtils from "./AssinaturaUtils";
import CartaoPlanoAtual from "./CartaoPlanoAtual";
import EscolhaPlanos from "./EscolhaPlanos";
import FaturasAPagar from "./FaturasAPagar";
import ListaFaturas from "./ListaFaturas";
import ModalCancelar from "./ModalCancelar";
import ModalPagar from "./ModalPagar";
import PacoteExtra from "./PacoteExtra";

/** Plano em uso, o que está em aberto, a troca de plano e as faturas. */
export default function AssinaturaAjustes() {
    const consultaAssinatura = useAssinatura();
    const consultaPlanos = usePlanos();
    const [cancelando, setCancelando] = useState(false);
    const [faturaAberta, setFaturaAberta] = useState<Fatura | null>(null);

    const { data: assinatura } = consultaAssinatura;
    const { data: planos } = consultaPlanos;

    if (!assinatura || !planos) {
        const tentarNovamente = () => {
            void consultaAssinatura.refetch();
            void consultaPlanos.refetch();
        };

        return consultaAssinatura.isError || consultaPlanos.isError ? (
            <ErroCarregamento titulo="Não foi possível abrir seu plano" aoTentarNovamente={tentarNovamente} />
        ) : (
            <Carregando />
        );
    }

    const agora = new Date();
    const modo = AssinaturaUtils.obterModo(assinatura, agora);
    const { a_pagar: faturasAPagar, proxima } = AssinaturaUtils.separarFaturas(
        assinatura.faturas_pendentes,
        agora,
        assinatura.cartao,
    );
    const temPeriodoPago = !assinatura.cortesia && modo !== AssinaturaUtils.ModoEscolha.CONTRATAR;

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo="Plano e faturas" voltar={{ para: "/ajustes", rotulo: "Voltar para os ajustes" }} />

            <FaturasAPagar faturas={faturasAPagar} agora={agora} aoPagar={setFaturaAberta} />
            <CartaoPlanoAtual
                assinatura={assinatura}
                proximaFatura={proxima}
                agora={agora}
                aoCancelar={() => setCancelando(true)}
            />

            {assinatura.cortesia || modo === AssinaturaUtils.ModoEscolha.REATIVAR ? null : (
                <EscolhaPlanos assinatura={assinatura} planos={planos} modo={modo} agora={agora} />
            )}
            {temPeriodoPago && assinatura.plano.orcamentos_por_mes !== null ? <PacoteExtra /> : null}

            <ListaFaturas agora={agora} aoPagar={setFaturaAberta} />

            {faturaAberta ? (
                <ModalPagar assinatura={assinatura} fatura={faturaAberta} aoFechar={() => setFaturaAberta(null)} />
            ) : null}
            {cancelando ? (
                <ModalCancelar assinatura={assinatura} agora={agora} aoFechar={() => setCancelando(false)} />
            ) : null}
        </div>
    );
}
