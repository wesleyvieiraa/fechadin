import { type Assinatura, calcularPrecoCiclo, type Fatura, formatarCentavos } from "@fechadin/shared";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Carimbo from "../../../../components/Carimbo";
import Folha from "../../../../components/Folha";
import { useReativarAssinatura } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/CartaoPlanoAtual.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as AssinaturaUtils from "./AssinaturaUtils";
import BarraUso from "./BarraUso";
import CartaoCobranca from "./CartaoCobranca";

type PropsCartaoPlanoAtual = {
    assinatura: Assinatura;
    proximaFatura: Fatura | null;
    agora: Date;
    aoCancelar: () => void;
};

export default function CartaoPlanoAtual({ assinatura, proximaFatura, agora, aoCancelar }: PropsCartaoPlanoAtual) {
    const reativar = useReativarAssinatura();
    const { plano, ciclo, cota_extra, cortesia } = assinatura;
    const gratuito = plano.preco_centavos === 0;
    const modo = AssinaturaUtils.obterModo(assinatura, agora);

    return (
        <Folha titulo="Seu plano" ordem={1}>
            <div className={styles.cabecalho}>
                <div>
                    <strong className={styles.nome}>{plano.nome}</strong>
                    {gratuito || cortesia ? null : (
                        <span className={styles.preco}>
                            {formatarCentavos(calcularPrecoCiclo(plano.preco_centavos, ciclo))}{" "}
                            {AssinaturaUtils.SUFIXO_CICLO[ciclo]}
                        </span>
                    )}
                </div>
                <Carimbo {...AssinaturaUtils.obterCarimboAssinatura(assinatura)} />
            </div>

            <p>{AssinaturaUtils.descreverSituacao(assinatura, agora)}</p>

            {proximaFatura ? (
                <p className={styles.proxima}>
                    Próxima cobrança: <strong>{formatarCentavos(proximaFatura.valor_centavos)}</strong> em{" "}
                    {AssinaturaUtils.formatarVencimento(proximaFatura.vencimento)}.
                </p>
            ) : null}

            {assinatura.renova && !cortesia ? <CartaoCobranca assinatura={assinatura} agora={agora} /> : null}

            {AssinaturaUtils.montarUsos(assinatura).map((uso) => (
                <BarraUso key={uso.rotulo} {...uso} />
            ))}

            {cota_extra > 0 ? (
                <p>
                    Mais <strong>{cota_extra}</strong> {cota_extra === 1 ? "orçamento extra" : "orçamentos extras"},
                    para quando a cota do mês acabar.
                </p>
            ) : null}

            {reativar.isError ? <Aviso variante="erro">{extrairMensagemErro(reativar.error)}</Aviso> : null}

            {modo === AssinaturaUtils.ModoEscolha.REATIVAR && !cortesia ? (
                <Botao
                    className={styles.acao}
                    carregando={reativar.isPending}
                    onClick={() => reativar.mutate(undefined)}
                >
                    Reativar assinatura
                </Botao>
            ) : null}
            {AssinaturaUtils.podeCancelar(assinatura, agora) ? (
                <Botao variante="texto" className={styles.cancelar} onClick={aoCancelar}>
                    {assinatura.renova ? "Cancelar assinatura" : "Ir para o plano Grátis"}
                </Botao>
            ) : null}
        </Folha>
    );
}
