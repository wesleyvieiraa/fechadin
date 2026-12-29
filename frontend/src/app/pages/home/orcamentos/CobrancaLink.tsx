import {
    type CondicoesCobranca,
    type DadosOrcamento,
    descreverCobranca,
    type EtapaCondicao,
    MAXIMO_ETAPAS_PAGAMENTO,
    MetodoPagamento,
    PARCELAS_MAXIMAS_LINK,
    ResponsavelTaxa,
} from "@fechadin/shared";
import { Plus } from "lucide-react";
import { type UseFormReturn, useWatch } from "react-hook-form";

import Alternativas from "../../../components/Alternativas";
import Botao from "../../../components/Botao";
import styles from "../../../styles/CondicoesPagamento.module.css";
import Sugestoes from "../../assistente/Sugestoes";
import * as CobrancaUtils from "./CobrancaUtils";
import LinhaEtapa from "./LinhaEtapa";
import * as OrcamentosUtils from "./OrcamentosUtils";

const TAXAS = [
    {
        valor: ResponsavelTaxa.EMPRESA,
        rotulo: "Eu absorvo",
        apoio: "O cliente paga o valor do orçamento. A taxa sai do que você recebe",
    },
    {
        valor: ResponsavelTaxa.CLIENTE,
        rotulo: "Passo para o cliente",
        apoio: "Você recebe o valor cheio. O cliente vê o total com a taxa antes de pagar",
    },
];

const OPCOES_PARCELAS = Array.from({ length: PARCELAS_MAXIMAS_LINK }, (_, i) => i + 1);

type PropsCobrancaLink = { formulario: UseFormReturn<DadosOrcamento>; cobranca: CondicoesCobranca };

/** Etapas, formas aceitas, parcelas e taxa do que é cobrado pelo link, com o texto que sai no orçamento. */
export default function CobrancaLink({ formulario, cobranca }: PropsCobrancaLink) {
    const { control, setValue, formState } = formulario;
    const [itens, descontoCentavos] = useWatch({ control, name: ["itens", "desconto_centavos"] });
    const { etapas, metodos, parcelas, taxa_por } = cobranca;
    const { total_centavos } = OrcamentosUtils.calcularTotais(itens, descontoCentavos);
    const parciais = CobrancaUtils.calcularParciais(total_centavos, cobranca);
    const mensagemErroMetodos = formState.errors.cobranca?.metodos?.message;
    const revalidar = { shouldDirty: true, shouldValidate: formState.isSubmitted };

    const mudarEtapas = (novas: EtapaCondicao[]) => setValue("cobranca.etapas", novas, revalidar);

    return (
        <div className={`${styles.link} ds-entrada`}>
            <div className={styles.grupo}>
                <strong className={styles.rotulo}>Quando o cliente paga</strong>
                <Sugestoes
                    rotulo="Modelos de divisão"
                    opcoes={CobrancaUtils.MODELOS_ETAPAS}
                    aoEscolher={mudarEtapas}
                    estaMarcada={(modelo) => CobrancaUtils.saoIguais(etapas, modelo)}
                />

                {etapas.length > 1 ? (
                    <ol className={styles.etapas}>
                        {etapas.map((etapa, posicao) => (
                            <LinhaEtapa
                                key={`${etapas.length}-${posicao}`}
                                formulario={formulario}
                                etapa={etapa}
                                posicao={posicao}
                                valorCentavos={parciais[posicao] ?? null}
                                aoRemover={
                                    posicao < etapas.length - 1
                                        ? () => mudarEtapas(CobrancaUtils.removerEtapa(etapas, posicao))
                                        : undefined
                                }
                            />
                        ))}
                    </ol>
                ) : null}

                {etapas.length < MAXIMO_ETAPAS_PAGAMENTO ? (
                    <Botao
                        variante="texto"
                        className={styles.incluir}
                        onClick={() => mudarEtapas(CobrancaUtils.incluirEtapa(etapas))}
                    >
                        <Plus size={18} aria-hidden="true" />
                        {etapas.length === 1 ? "Dividir do meu jeito" : "Incluir etapa"}
                    </Botao>
                ) : null}
                {etapas.length > 1 ? (
                    <p className={styles.nota}>
                        A primeira etapa é cobrada quando o cliente aprova. As outras, quando você clicar em cobrar.
                    </p>
                ) : null}
            </div>

            <div className={styles.grupo}>
                <strong className={styles.rotulo}>Formas aceitas</strong>
                <Sugestoes
                    rotulo="Formas aceitas"
                    opcoes={CobrancaUtils.METODOS}
                    aoEscolher={(metodo) =>
                        setValue("cobranca.metodos", CobrancaUtils.alternarMetodo(metodos, metodo), revalidar)
                    }
                    estaMarcada={(metodo) => metodos.includes(metodo)}
                />
                {mensagemErroMetodos ? (
                    <span className={styles.erro} role="alert">
                        {mensagemErroMetodos}
                    </span>
                ) : null}
            </div>

            {metodos.includes(MetodoPagamento.CARTAO) ? (
                <label className={styles.parcelas}>
                    <span className={styles.rotulo}>Parcelas no cartão</span>
                    <select
                        value={parcelas}
                        onChange={(evento) => setValue("cobranca.parcelas", Number(evento.target.value), revalidar)}
                    >
                        {OPCOES_PARCELAS.map((quantidade) => (
                            <option key={quantidade} value={quantidade}>
                                {quantidade === 1 ? "Só à vista" : `Até ${quantidade}x`}
                            </option>
                        ))}
                    </select>
                </label>
            ) : null}

            <Alternativas
                rotulo="Taxa do pagamento"
                alternativas={TAXAS}
                escolhida={taxa_por}
                aoEscolher={(responsavel) => setValue("cobranca.taxa_por", responsavel, revalidar)}
            />

            {metodos.length > 0 ? (
                <p className={styles.previa} aria-live="polite">
                    <span>No orçamento vai sair assim:</span>
                    <strong>{descreverCobranca(cobranca)}</strong>
                </p>
            ) : null}
        </div>
    );
}
