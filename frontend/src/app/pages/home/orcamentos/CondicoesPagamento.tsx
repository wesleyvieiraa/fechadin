import { CONDICOES_COBRANCA_INICIAIS, type CondicoesCobranca, type DadosOrcamento } from "@fechadin/shared";
import { HandCoins, Link2 } from "lucide-react";
import { useRef } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";

import Alternativas from "../../../components/Alternativas";
import CampoNumero from "../../../components/CampoNumero";
import CampoPercentual from "../../../components/CampoPercentual";
import CampoTexto from "../../../components/CampoTexto";
import styles from "../../../styles/CondicoesPagamento.module.css";
import CobrancaLink from "./CobrancaLink";
import ValorParcela from "./ValorParcela";

const LUGARES = [
    {
        valor: "link" as const,
        rotulo: "Pelo link do orçamento",
        apoio: "O cliente aprova e paga na mesma página",
        Icone: Link2,
    },
    {
        valor: "fora" as const,
        rotulo: "Direto com você",
        apoio: "Dinheiro, maquininha ou sua chave Pix",
        Icone: HandCoins,
    },
];

type PropsCondicoesPagamento = {
    formulario: UseFormReturn<DadosOrcamento>;
    /** A empresa recebe pelo link; sem isso, só há o texto livre. */
    podeCobrar: boolean;
    /** O preenchimento inicial veio dos últimos orçamentos. */
    doCostume: boolean;
};

/** Como este orçamento é pago; o que foi preenchido em um lugar volta quando a pessoa alterna entre os dois. */
export default function CondicoesPagamento({ formulario, podeCobrar, doCostume }: PropsCondicoesPagamento) {
    const { control, setValue, getValues, clearErrors } = formulario;
    const cobranca = useWatch({ control, name: "cobranca" });
    const cobrancaAnterior = useRef<CondicoesCobranca | null>(null);

    const mudarLugar = (lugar: "link" | "fora") => {
        if (lugar === "link") {
            setValue("cobranca", cobrancaAnterior.current ?? CONDICOES_COBRANCA_INICIAIS, { shouldDirty: true });
            setValue("parcelas", null);
            setValue("acrescimo_percentual", null);
        } else {
            cobrancaAnterior.current = getValues("cobranca") ?? null;
            setValue("cobranca", null, { shouldDirty: true });
        }

        clearErrors(["pagamento", "parcelas", "acrescimo_percentual", "cobranca"]);
    };

    return (
        <div className={styles.condicoes}>
            {doCostume ? (
                <p className={styles.costume}>
                    Já veio como você mais usa nos últimos orçamentos. Mude à vontade: vale só para este.
                </p>
            ) : null}

            {podeCobrar || cobranca ? (
                <Alternativas
                    rotulo="Onde o cliente paga"
                    alternativas={LUGARES}
                    escolhida={cobranca ? "link" : "fora"}
                    aoEscolher={mudarLugar}
                />
            ) : null}

            {cobranca ? (
                <CobrancaLink formulario={formulario} cobranca={cobranca} />
            ) : (
                <>
                    <CampoTexto
                        controle={control}
                        nome="pagamento"
                        rotulo="Forma de pagamento"
                        placeholder="Ex.: 50% de sinal no Pix e o resto na entrega"
                        autoComplete="off"
                        maxLength={200}
                    />
                    <div className={styles.linhaDupla}>
                        <CampoNumero
                            controle={control}
                            nome="parcelas"
                            rotulo="Parcelas no cartão (opcional)"
                            textoApoio="Divide o total do orçamento."
                            placeholder="Ex.: 12"
                        />
                        <CampoPercentual
                            controle={control}
                            nome="acrescimo_percentual"
                            rotulo="Acréscimo no parcelado, em %"
                            textoApoio="Quanto o total aumenta. Use 0 para sem juros."
                            placeholder="Ex.: 10"
                        />
                    </div>
                    <ValorParcela controle={control} />
                </>
            )}
        </div>
    );
}
