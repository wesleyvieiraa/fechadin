import { type DadosCondicoesEmpresa, type DadosEmpresa, esquemaCondicoesEmpresa } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { type FormEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import Aviso from "../../components/Aviso";
import CampoNumero from "../../components/CampoNumero";
import CampoPercentual from "../../components/CampoPercentual";
import CampoTexto from "../../components/CampoTexto";
import CampoTextoLongo from "../../components/CampoTextoLongo";
import { useSalvarCondicoes } from "../../queries/empresa.queries";
import { useRascunho } from "../../hooks/useRascunho";
import styles from "../../styles/Assistente.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import * as RascunhoUtil from "../../utils/rascunho";
import * as AssistenteUtils from "./AssistenteUtils";
import AvisoCorrecao from "./AvisoCorrecao";
import MolduraPasso from "./MolduraPasso";
import Sugestoes from "./Sugestoes";
import { useCorrecaoTexto } from "./useCorrecaoTexto";

const OPCOES_PAGAMENTO = AssistenteUtils.SUGESTOES_PAGAMENTO.map((texto) => ({ valor: texto, rotulo: texto }));
const OPCOES_VALIDADE = AssistenteUtils.SUGESTOES_VALIDADE.map((dias) => ({ valor: dias, rotulo: `${dias} dias` }));

type PropsPassoCondicoes = {
    empresa: DadosEmpresa;
    usuarioId: string;
    aoAvancar: () => void;
    encerrando?: boolean;
    erroEncerrar?: string;
    emAjustes?: boolean;
};

export default function PassoCondicoes({
    empresa,
    usuarioId,
    aoAvancar,
    encerrando = false,
    erroEncerrar,
    emAjustes,
}: PropsPassoCondicoes) {
    const salvarCondicoes = useSalvarCondicoes();
    const [esperandoRevisao, setEsperandoRevisao] = useState(false);
    const [pedirConferencia, setPedirConferencia] = useState(false);

    const formulario = useForm<DadosCondicoesEmpresa>({
        resolver: zodResolver(esquemaCondicoesEmpresa),
        defaultValues: {
            ...AssistenteUtils.montarCondicoes(empresa),
            ...RascunhoUtil.ler<DadosCondicoesEmpresa>(usuarioId, "condicoes"),
        },
    });

    const limparRascunho = useRascunho(formulario, usuarioId, "condicoes");
    const correcaoPagamento = useCorrecaoTexto(formulario, "pagamento_padrao", usuarioId);
    const correcaoObservacoes = useCorrecaoTexto(formulario, "observacoes_padrao", usuarioId);

    const pagamento = useWatch({ control: formulario.control, name: "pagamento_padrao" }) ?? "";

    const alternarPagamento = (sugestao: string) => {
        const texto = AssistenteUtils.alternarPagamento(formulario.getValues("pagamento_padrao") ?? "", sugestao);

        correcaoPagamento.preencher(texto, AssistenteUtils.temSoSugestoes(texto));

        const [parcelas, acrescimo] = formulario.getValues(["parcelas_padrao", "acrescimo_padrao_percentual"]);
        const novas = AssistenteUtils.ajustarParcelas({ parcelas, acrescimo }, sugestao, texto);

        formulario.setValue("parcelas_padrao", novas.parcelas, { shouldDirty: true });
        formulario.setValue("acrescimo_padrao_percentual", novas.acrescimo, { shouldDirty: true });
    };

    const concluir = () => {
        limparRascunho();
        aoAvancar();
    };

    const salvar = formulario.handleSubmit((dados) => salvarCondicoes.mutate(dados, { onSuccess: concluir }));

    /** Um texto trocado no momento do envio volta para a tela, para o usuário conferir antes de salvar. */
    const enviar = async (evento: FormEvent) => {
        evento.preventDefault();
        setEsperandoRevisao(true);

        const ajustes = await Promise.all([correcaoPagamento.concluir(), correcaoObservacoes.concluir()]);
        const ajustou = ajustes.includes(true);

        setEsperandoRevisao(false);
        setPedirConferencia(ajustou);

        if (!ajustou) {
            await salvar();
        }
    };

    return (
        <MolduraPasso
            passo={3}
            emAjustes={emAjustes}
            titulo="Suas condições de sempre"
            textoApoio="Entram sozinhas em todo orçamento. Dá para mudar em cada um."
            urlVoltar="/assistente/contato"
            textoBotao="Concluir"
            mensagemErro={salvarCondicoes.isError ? extrairMensagemErro(salvarCondicoes.error) : erroEncerrar}
            carregando={esperandoRevisao || salvarCondicoes.isPending || encerrando}
            aoEnviar={(evento) => void enviar(evento)}
            aoPular={aoAvancar}
        >
            <div className={styles.campoComSugestoes}>
                <div>
                    <CampoTexto
                        controle={formulario.control}
                        nome="pagamento_padrao"
                        rotulo="Formas de pagamento"
                        textoApoio="Marque quantas quiser ou escreva do seu jeito."
                        placeholder="Como você costuma receber"
                        autoComplete="off"
                        ocupado={correcaoPagamento.revisando}
                        aoSair={correcaoPagamento.revisar}
                    />
                    <AvisoCorrecao visivel={correcaoPagamento.ajustado} aoReverter={correcaoPagamento.reverter} />
                </div>
                <Sugestoes
                    rotulo="Sugestões de pagamento"
                    opcoes={OPCOES_PAGAMENTO}
                    aoEscolher={alternarPagamento}
                    estaMarcada={(sugestao) => AssistenteUtils.possuiPagamento(pagamento, sugestao)}
                />
            </div>

            <div className={styles.linhaDupla}>
                <CampoNumero
                    controle={formulario.control}
                    nome="parcelas_padrao"
                    rotulo="Parcelas no cartão (opcional)"
                    textoApoio="Divide o total do orçamento."
                    placeholder="Ex.: 12"
                />
                <CampoPercentual
                    controle={formulario.control}
                    nome="acrescimo_padrao_percentual"
                    rotulo="Acréscimo no parcelado, em %"
                    textoApoio="Quanto o total aumenta. Use 0 para sem juros."
                    placeholder="Ex.: 10"
                />
            </div>

            <div className={styles.campoComSugestoes}>
                <CampoNumero
                    controle={formulario.control}
                    nome="validade_padrao_dias"
                    rotulo="Validade do orçamento, em dias"
                />
                <Sugestoes
                    rotulo="Sugestões de validade"
                    opcoes={OPCOES_VALIDADE}
                    aoEscolher={(dias) =>
                        formulario.setValue("validade_padrao_dias", dias, { shouldDirty: true, shouldValidate: true })
                    }
                />
            </div>

            <div>
                <CampoTextoLongo
                    controle={formulario.control}
                    nome="observacoes_padrao"
                    rotulo="Observações (opcional)"
                    placeholder="Ex.: material incluso, garantia de 90 dias"
                    ocupado={correcaoObservacoes.revisando}
                    aoSair={correcaoObservacoes.revisar}
                />
                <AvisoCorrecao visivel={correcaoObservacoes.ajustado} aoReverter={correcaoObservacoes.reverter} />
            </div>

            {pedirConferencia ? (
                <Aviso variante="alerta">Ajustamos a escrita. Confira e {emAjustes ? "salve" : "conclua"}.</Aviso>
            ) : null}
        </MolduraPasso>
    );
}
