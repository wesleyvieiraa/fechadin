import { type DadosCondicoesEmpresa, type DadosEmpresa, esquemaCondicoesEmpresa } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { type FormEvent, useState } from "react";
import { useForm } from "react-hook-form";

import Aviso from "../../components/Aviso";
import CampoNumero from "../../components/CampoNumero";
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
    const correcaoObservacoes = useCorrecaoTexto(formulario, "observacoes_padrao", usuarioId);

    const concluir = () => {
        limparRascunho();
        aoAvancar();
    };

    const salvar = formulario.handleSubmit((dados) => salvarCondicoes.mutate(dados, { onSuccess: concluir }));

    /** Um texto trocado no momento do envio volta para a tela, para o usuário conferir antes de salvar. */
    const enviar = async (evento: FormEvent) => {
        evento.preventDefault();
        setEsperandoRevisao(true);

        const ajustou = await correcaoObservacoes.concluir();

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
            textoApoio="Entram sozinhas em todo orçamento. A forma de pagamento você escolhe em cada um."
            urlVoltar="/assistente/contato"
            textoBotao="Concluir"
            mensagemErro={salvarCondicoes.isError ? extrairMensagemErro(salvarCondicoes.error) : erroEncerrar}
            carregando={esperandoRevisao || salvarCondicoes.isPending || encerrando}
            aoEnviar={(evento) => void enviar(evento)}
            aoPular={aoAvancar}
        >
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
