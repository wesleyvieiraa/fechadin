import type { MetodoPagamento } from "@fechadin/shared";
import {
    aplicarMascaraDocumento,
    type DadosPagarEtapa,
    esquemaPagarEtapa,
    formatarCentavos,
    NOMES_METODO_PAGAMENTO,
    type OpcaoPagamento,
    type PagamentoIniciado,
    type PagamentoPublico,
    ResponsavelTaxa,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Barcode, CreditCard, QrCode } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import Alternativas from "../../components/Alternativas";
import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import CampoTexto from "../../components/CampoTexto";
import { useIniciarPagamento } from "../../queries/orcamento-publico.queries";
import styles from "../../styles/PagamentoCliente.module.css";
import { extrairMensagemErro } from "../../utils/alerts";

const ICONES = { pix: QrCode, boleto: Barcode, cartao: CreditCard };

const APOIOS: Record<MetodoPagamento, string> = {
    pix: "Cai na hora",
    boleto: "Até 3 dias úteis para confirmar",
    cartao: "Crédito, na página segura do Asaas",
};

const descreverParcela = ({ parcelas, valor_parcela_centavos, total_centavos }: OpcaoPagamento): string => {
    return parcelas === 1
        ? `À vista, ${formatarCentavos(total_centavos)}`
        : `${parcelas}x de ${formatarCentavos(valor_parcela_centavos)}, total ${formatarCentavos(total_centavos)}`;
};

type PropsEscolhaPagamento = {
    token: string;
    opcoes: OpcaoPagamento[];
    pagamento: PagamentoPublico;
    previa: boolean;
    aoIniciar: (iniciado: PagamentoIniciado) => void;
};

/** Formas da etapa com o total de cada uma, as parcelas do cartão e, quando falta, o documento de quem paga. */
export default function EscolhaPagamento({ token, opcoes, pagamento, previa, aoIniciar }: PropsEscolhaPagamento) {
    const iniciarPagamento = useIniciarPagamento(token);
    const formulario = useForm<DadosPagarEtapa>({
        resolver: zodResolver(esquemaPagarEtapa),
        defaultValues: { metodo: opcoes[0]?.metodo, parcelas: 1, documento: "" },
    });
    const { control, setValue, setError } = formulario;
    const [metodo, parcelas] = useWatch({ control, name: ["metodo", "parcelas"] });

    const aVista = opcoes.filter((opcao) => opcao.parcelas === 1);
    const doMetodo = opcoes.filter((opcao) => opcao.metodo === metodo);
    const escolhida = doMetodo.find((opcao) => opcao.parcelas === parcelas) ?? doMetodo[0];

    if (!escolhida) {
        return <Aviso variante="alerta">Nenhuma forma de pagamento disponível agora. Fale com a empresa.</Aviso>;
    }

    const mudarMetodo = (novo: MetodoPagamento) => {
        setValue("metodo", novo);
        setValue("parcelas", 1);
    };

    const enviar = formulario.handleSubmit((dados) => {
        if (pagamento.pede_documento && !dados.documento) {
            setError("documento", { message: "Informe seu CPF ou CNPJ." }, { shouldFocus: true });

            return;
        }

        iniciarPagamento.mutate(dados, { onSuccess: aoIniciar });
    });

    return (
        <form className={styles.escolha} onSubmit={(evento) => void enviar(evento)} noValidate>
            <Alternativas
                rotulo="Como você quer pagar?"
                empilhadas
                escolhida={metodo}
                disabled={iniciarPagamento.isPending}
                aoEscolher={mudarMetodo}
                alternativas={aVista.map((opcao) => ({
                    valor: opcao.metodo,
                    rotulo: NOMES_METODO_PAGAMENTO[opcao.metodo],
                    apoio: APOIOS[opcao.metodo],
                    Icone: ICONES[opcao.metodo],
                    lateral: formatarCentavos(opcao.total_centavos),
                }))}
            />

            {doMetodo.length > 1 ? (
                <label className={styles.parcelas}>
                    <span>Parcelas</span>
                    <select
                        value={escolhida.parcelas}
                        disabled={iniciarPagamento.isPending}
                        onChange={(evento) => setValue("parcelas", Number(evento.target.value))}
                    >
                        {doMetodo.map((opcao) => (
                            <option key={opcao.parcelas} value={opcao.parcelas}>
                                {descreverParcela(opcao)}
                            </option>
                        ))}
                    </select>
                </label>
            ) : null}

            {pagamento.pede_documento ? (
                <CampoTexto
                    controle={control}
                    nome="documento"
                    rotulo="Seu CPF ou CNPJ"
                    textoApoio="O banco exige para gerar a cobrança."
                    formatar={aplicarMascaraDocumento}
                    inputMode="numeric"
                    autoComplete="off"
                />
            ) : null}

            {pagamento.taxa_por === ResponsavelTaxa.CLIENTE ? (
                <p className={styles.nota}>Os valores já incluem a taxa do meio de pagamento.</p>
            ) : null}
            {iniciarPagamento.isError ? (
                <Aviso variante="erro">{extrairMensagemErro(iniciarPagamento.error)}</Aviso>
            ) : null}

            <Botao type="submit" className={styles.pagar} disabled={previa} carregando={iniciarPagamento.isPending}>
                Pagar {formatarCentavos(escolhida.total_centavos)}
            </Botao>
        </form>
    );
}
