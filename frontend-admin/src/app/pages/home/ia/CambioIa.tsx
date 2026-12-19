import {
    type CambioIa,
    type CotacaoDolar,
    type DadosCambioIa,
    esquemaCambioIa,
    PermissaoAdmin,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, DollarSign, Percent } from "lucide-react";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoDecimal from "../../../components/CampoDecimal";
import Carregando from "../../../components/Carregando";
import Cartao from "../../../components/Cartao";
import CartaoIndicador from "../../../components/CartaoIndicador";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { usePode } from "../../../queries/autenticacao.queries";
import { useCambioIa, useSalvarCambioIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import * as IaUtils from "./IaUtils";

function FormularioFator({ cambio }: { cambio: CambioIa }) {
    const pode = usePode();
    const salvarCambio = useSalvarCambioIa();
    const podeEditar = pode(PermissaoAdmin.IA_EDITAR);

    const formulario = useForm<DadosCambioIa>({
        resolver: zodResolver(esquemaCambioIa),
        defaultValues: { fator_cambio: cambio.fator_cambio },
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarCambio.mutate(dados, {
            onSuccess: (salvo) => {
                formulario.reset({ fator_cambio: salvo.fator_cambio });
                alertaSucesso("Fator de câmbio salvo.");
            },
        });
    });

    return (
        <Cartao titulo="Fator de câmbio" subtitulo="Custo em R$ = custo em US$ × PTAX × fator.">
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                <CampoDecimal
                    controle={formulario.control}
                    nome="fator_cambio"
                    rotulo="Fator"
                    casas={4}
                    textoApoio="Cobre o spread do cartão e o IOF. Vale para os próximos usos; o custo já registrado guarda o fator da época."
                />

                {podeEditar ? (
                    <div className={styles.acoesFormulario}>
                        <Botao
                            type="submit"
                            carregando={salvarCambio.isPending}
                            disabled={!formulario.formState.isDirty}
                        >
                            Salvar fator
                        </Botao>
                    </div>
                ) : null}
            </form>
        </Cartao>
    );
}

export default function CambioIaPage() {
    const { data: cambio, isPending, isFetching, isError, refetch } = useCambioIa();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const [ultima] = cambio.cotacoes;

    const colunas: ColunaTabela<CotacaoDolar>[] = [
        { chave: "dia", titulo: "Dia", renderizar: (cotacao) => IaUtils.formatarDiaCompleto(cotacao.dia) },
        {
            chave: "venda",
            titulo: "PTAX de venda",
            alinhamento: "direita",
            renderizar: (cotacao) => <span className={styles.numero}>R$ {IaUtils.formatarPtax(cotacao.venda)}</span>,
        },
        {
            chave: "efetivo",
            titulo: "Com o fator",
            alinhamento: "direita",
            renderizar: (cotacao) => (
                <span className={styles.numero}>R$ {IaUtils.formatarPtax(cotacao.venda * cambio.fator_cambio)}</span>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <div className={styles.indicadores}>
                <CartaoIndicador
                    rotulo="PTAX de venda"
                    icone={DollarSign}
                    valor={ultima ? `R$ ${IaUtils.formatarPtax(ultima.venda)}` : undefined}
                    detalhe={ultima ? `Cotação de ${IaUtils.formatarDiaCompleto(ultima.dia)}` : "Nenhuma cotação ainda"}
                />
                <CartaoIndicador
                    rotulo="Fator"
                    icone={Percent}
                    valor={IaUtils.formatarPtax(cambio.fator_cambio)}
                    detalhe={`${IaUtils.formatarInteiro(Math.round((cambio.fator_cambio - 1) * 1000) / 10)}% sobre a PTAX`}
                />
                <CartaoIndicador
                    rotulo="Dólar efetivo"
                    icone={CalendarDays}
                    valor={ultima ? `R$ ${IaUtils.formatarPtax(ultima.venda * cambio.fator_cambio)}` : undefined}
                    detalhe="O que cada US$ de IA custa hoje"
                />
            </div>

            <div className={styles.colunasCambio}>
                <FormularioFator cambio={cambio} />

                <Cartao titulo="Últimas cotações" semEspaco>
                    <Tabela
                        legenda="Últimas cotações do dólar"
                        colunas={colunas}
                        registros={cambio.cotacoes}
                        chaveRegistro={(cotacao) => cotacao.dia}
                        carregando={isFetching}
                        textoVazio="Nenhuma cotação sincronizada ainda. O worker busca a PTAX no Banco Central às 13h30 e às 18h00."
                        aoAtualizar={() => void refetch()}
                    />
                </Cartao>
            </div>
        </div>
    );
}
