import { formatarCentavos, type PainelAdmin } from "@fechadin/shared";
import { BadgeDollarSign, Bot, Building2, CircleAlert, Info, Repeat, UserMinus, Users } from "lucide-react";

import Cartao from "../../../components/Cartao";
import CartaoIndicador from "../../../components/CartaoIndicador";
import ErroCarregamento from "../../../components/ErroCarregamento";
import GraficoBarras from "../../../components/GraficoBarras";
import { usePainel } from "../../../queries/painel.queries";
import styles from "../../../styles/PainelPage.module.css";

const FORMATO_INTEIRO = new Intl.NumberFormat("pt-BR");
const FORMATO_PERCENTUAL = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const FORMATO_REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const formatarInteiro = (valor: number) => FORMATO_INTEIRO.format(valor);

/** Centavo quebrado não some: abaixo de R$ 0,01 aparece como "< R$ 0,01". */
const formatarReais = (valor: number) =>
    valor > 0 && valor < 0.01 ? `< ${FORMATO_REAIS.format(0.01)}` : FORMATO_REAIS.format(valor);

const montarValorInadimplencia = ({ inadimplencia }: PainelAdmin) => {
    const quantidade = formatarInteiro(inadimplencia.quantidade);

    return inadimplencia.percentual === null
        ? quantidade
        : `${quantidade} (${formatarPercentual(inadimplencia.percentual)})`;
};
const formatarPercentual = (valor: number | null) => (valor === null ? "-" : `${FORMATO_PERCENTUAL.format(valor)}%`);

/** Plural simples: "1 assinante", "2 assinantes". */
const contar = (quantidade: number, singular: string, plural: string) => {
    return `${formatarInteiro(quantidade)} ${quantidade === 1 ? singular : plural}`;
};

const montarDetalheAssinantes = ({ em_teste, em_cortesia }: PainelAdmin) => {
    return `${contar(em_teste, "em teste", "em teste")}, ${contar(em_cortesia, "em cortesia", "em cortesia")}`;
};

export default function PainelPage() {
    const { data: painel, isError, refetch } = usePainel();

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const custoSobreMrr =
        painel && painel.mrr_centavos > 0 ? (painel.custo_ia_brl * 10_000) / painel.mrr_centavos : null;

    return (
        <div className={styles.pagina}>
            <section className={styles.grade} aria-label="Receita e clientes">
                <CartaoIndicador
                    rotulo="MRR"
                    icone={BadgeDollarSign}
                    dinheiro
                    valor={painel ? formatarCentavos(painel.mrr_centavos) : undefined}
                    detalhe={
                        painel
                            ? contar(painel.assinantes_ativos, "assinante pagante", "assinantes pagantes")
                            : undefined
                    }
                />
                <CartaoIndicador
                    rotulo="Assinantes ativos"
                    icone={Users}
                    valor={painel ? formatarInteiro(painel.assinantes_ativos) : undefined}
                    detalhe={painel ? montarDetalheAssinantes(painel) : undefined}
                />
                <CartaoIndicador
                    rotulo="Cadastros no mês"
                    icone={Building2}
                    valor={painel ? formatarInteiro(painel.cadastros_mes) : undefined}
                    detalhe={painel ? `${formatarInteiro(painel.cadastros_total)} no total` : undefined}
                />
                <CartaoIndicador
                    rotulo="Inadimplência"
                    icone={CircleAlert}
                    valor={painel ? montarValorInadimplencia(painel) : undefined}
                    detalhe={
                        painel
                            ? `${formatarCentavos(painel.inadimplencia.mrr_em_risco_centavos)} por mês em risco`
                            : undefined
                    }
                />
            </section>

            <section className={styles.grade} aria-label="Conversão, cancelamentos e custo">
                <CartaoIndicador
                    rotulo="Conversão do teste"
                    icone={Repeat}
                    valor={painel ? formatarPercentual(painel.conversao.percentual) : undefined}
                    detalhe={
                        painel
                            ? `${formatarInteiro(painel.conversao.convertidos)} de ${contar(painel.conversao.testes_encerrados, "teste encerrado", "testes encerrados")} no mês`
                            : undefined
                    }
                />
                <CartaoIndicador
                    rotulo="Cancelamentos no mês"
                    icone={UserMinus}
                    valor={painel ? formatarInteiro(painel.cancelamentos.quantidade) : undefined}
                    detalhe={
                        painel
                            ? `${formatarCentavos(painel.cancelamentos.mrr_perdido_centavos)} de MRR perdido`
                            : undefined
                    }
                />
                <CartaoIndicador
                    rotulo="Custo de IA no mês"
                    icone={Bot}
                    valor={painel ? formatarReais(painel.custo_ia_brl) : undefined}
                    detalhe={custoSobreMrr === null ? undefined : `${formatarPercentual(custoSobreMrr)} do MRR`}
                />
            </section>

            <div className={styles.graficos}>
                <Cartao titulo="Cadastros por dia" subtitulo="Últimos 30 dias, no horário de Brasília.">
                    {painel ? (
                        <GraficoBarras
                            barras={painel.por_dia.map(({ dia, cadastros }) => ({
                                dia,
                                valor: cadastros,
                                detalhes: [contar(cadastros, "cadastro", "cadastros")],
                            }))}
                            colunas={["Cadastros"]}
                            formatarEixo={formatarInteiro}
                            inteiro
                        />
                    ) : (
                        <div className={styles.esqueleto} />
                    )}
                </Cartao>

                <Cartao titulo="Orçamentos por dia" subtitulo="Primeira versão gerada, somando todos os clientes.">
                    {painel ? (
                        <GraficoBarras
                            barras={painel.por_dia.map(({ dia, orcamentos }) => ({
                                dia,
                                valor: orcamentos,
                                detalhes: [contar(orcamentos, "orçamento", "orçamentos")],
                            }))}
                            colunas={["Orçamentos"]}
                            formatarEixo={formatarInteiro}
                            inteiro
                        />
                    ) : (
                        <div className={styles.esqueleto} />
                    )}
                </Cartao>
            </div>

            <p className={styles.nota}>
                <Info size={16} aria-hidden="true" />
                Os números se atualizam sozinhos a cada cadastro, mudança de assinatura e orçamento gerado. MRR conta as
                assinaturas pagas, ativas ou em atraso, sem cortesia; a anual entra por 1/12.
            </p>
        </div>
    );
}
