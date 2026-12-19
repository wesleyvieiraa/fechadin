import { esquemaLimitesAlertaIa, type LimitesAlertaIa, PermissaoAdmin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoNumero from "../../../components/CampoNumero";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { useLimitesAlertaIa, useSalvarLimitesAlertaIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import { alertaSucesso } from "../../../utils/alerts";

function FormularioLimites({ limites }: { limites: LimitesAlertaIa }) {
    const pode = usePode();
    const salvarLimites = useSalvarLimitesAlertaIa();
    const podeEditar = pode(PermissaoAdmin.IA_EDITAR);

    const formulario = useForm<LimitesAlertaIa>({
        resolver: zodResolver(esquemaLimitesAlertaIa),
        defaultValues: limites,
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarLimites.mutate(dados, {
            onSuccess: (salvos) => {
                formulario.reset(salvos);
                alertaSucesso("Limites dos alertas salvos.");
            },
        });
    });

    return (
        <form className={styles.formulario} onSubmit={enviar} noValidate>
            <fieldset className={styles.camposDuplos} disabled={!podeEditar}>
                <CampoNumero
                    controle={formulario.control}
                    nome="ia_limite_empresa_mes_centavos"
                    rotulo="Por cliente no mês"
                    formato="moeda"
                    textoApoio="Avisa uma vez por mês quando um cliente passa deste gasto."
                />
                <CampoNumero
                    controle={formulario.control}
                    nome="ia_limite_dia_centavos"
                    rotulo="Total no dia"
                    formato="moeda"
                    textoApoio="Avisa uma vez por dia quando a soma de todos os clientes passa deste gasto."
                />
            </fieldset>

            {podeEditar ? (
                <div className={styles.acoesFormulario}>
                    <Botao type="submit" carregando={salvarLimites.isPending} disabled={!formulario.formState.isDirty}>
                        Salvar limites
                    </Botao>
                </div>
            ) : null}
        </form>
    );
}

/** Limites em R$ que disparam os alertas de gasto; o worker confere a cada hora. */
export default function LimitesAlertaIaCartao() {
    const { data: limites, isPending, isError, refetch } = useLimitesAlertaIa();

    return (
        <Cartao
            titulo="Alertas de gasto"
            subtitulo="Conferido a cada hora, em R$ e no horário de Brasília. O aviso chega no sino, no navegador e no Telegram."
        >
            {isError ? <ErroCarregamento aoTentarNovamente={() => void refetch()} /> : null}
            {isPending ? <div className={styles.esqueletoLimites} /> : null}
            {limites ? <FormularioLimites limites={limites} /> : null}
        </Cartao>
    );
}
