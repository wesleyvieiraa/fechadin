import {
    type CustoIaPorEmpresa,
    type CustoIaPorModelo,
    type CustoIaPorOrcamento,
    type CustoIaPorProvedor,
    type CustoIaPorTarefa,
    formatarCentavos,
    NOMES_PROVEDOR_IA,
    NOMES_TAREFA_IA,
} from "@fechadin/shared";
import { Bot, DollarSign, FileText, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import Aviso from "../../../components/Aviso";
import Cartao from "../../../components/Cartao";
import CartaoIndicador from "../../../components/CartaoIndicador";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useCustosIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import GraficoGastoDiario from "./GraficoGastoDiario";
import * as IaUtils from "./IaUtils";
import LimitesAlertaIaCartao from "./LimitesAlertaIa";

const numero = (texto: string) => <span className={styles.numero}>{texto}</span>;

const colunasCusto = <Registro extends { custo_usd: number; custo_brl: number }>(): ColunaTabela<Registro>[] => [
    {
        chave: "custo_usd",
        titulo: "US$",
        alinhamento: "direita",
        renderizar: (registro) => numero(IaUtils.formatarUsd(registro.custo_usd)),
    },
    {
        chave: "custo_brl",
        titulo: "R$",
        alinhamento: "direita",
        renderizar: (registro) => numero(IaUtils.formatarBrl(registro.custo_brl)),
    },
];

const COLUNAS_TAREFA: ColunaTabela<CustoIaPorTarefa>[] = [
    { chave: "tarefa", titulo: "Tarefa", renderizar: (linha) => <b>{NOMES_TAREFA_IA[linha.tarefa]}</b> },
    {
        chave: "tentativas",
        titulo: "Tentativas",
        alinhamento: "direita",
        renderizar: (linha) => numero(IaUtils.formatarInteiro(linha.tentativas)),
    },
    {
        chave: "fallback",
        titulo: "Fallback",
        alinhamento: "direita",
        renderizar: (linha) =>
            numero(linha.taxa_fallback === null ? "-" : `${linha.taxa_fallback.toLocaleString("pt-BR")}%`),
    },
    {
        chave: "latencia",
        titulo: "Latência média",
        alinhamento: "direita",
        renderizar: (linha) => numero(`${IaUtils.formatarInteiro(linha.latencia_media_ms)} ms`),
    },
    ...colunasCusto<CustoIaPorTarefa>(),
];

const COLUNAS_MODELO: ColunaTabela<CustoIaPorModelo>[] = [
    {
        chave: "modelo",
        titulo: "Modelo",
        renderizar: (linha) => (
            <span className={styles.nomeModelo}>
                <b>{linha.modelo}</b>
                <small>{NOMES_PROVEDOR_IA[linha.provedor]}</small>
            </span>
        ),
    },
    {
        chave: "tentativas",
        titulo: "Tentativas",
        alinhamento: "direita",
        renderizar: (linha) => numero(IaUtils.formatarInteiro(linha.tentativas)),
    },
    {
        chave: "erros",
        titulo: "Com erro",
        alinhamento: "direita",
        renderizar: (linha) =>
            numero(
                linha.erros === 0
                    ? "0"
                    : `${IaUtils.formatarInteiro(linha.erros)} (${Math.round((linha.erros * 100) / linha.tentativas)}%)`,
            ),
    },
    {
        chave: "latencia",
        titulo: "Latência média",
        alinhamento: "direita",
        renderizar: (linha) => numero(`${IaUtils.formatarInteiro(linha.latencia_media_ms)} ms`),
    },
    ...colunasCusto<CustoIaPorModelo>(),
];

const COLUNAS_PROVEDOR: ColunaTabela<CustoIaPorProvedor>[] = [
    { chave: "provedor", titulo: "Provedor", renderizar: (linha) => <b>{NOMES_PROVEDOR_IA[linha.provedor]}</b> },
    {
        chave: "tentativas",
        titulo: "Tentativas",
        alinhamento: "direita",
        renderizar: (linha) => numero(IaUtils.formatarInteiro(linha.tentativas)),
    },
    ...colunasCusto<CustoIaPorProvedor>(),
];

const COLUNAS_EMPRESA: ColunaTabela<CustoIaPorEmpresa>[] = [
    {
        chave: "nome",
        titulo: "Cliente",
        renderizar: (linha) => (
            <Link className={styles.linkTabela} to={`/empresas/${linha.empresa_id}`}>
                {linha.nome}
            </Link>
        ),
    },
    { chave: "plano", titulo: "Plano", renderizar: (linha) => linha.plano ?? "-" },
    {
        chave: "orcamentos",
        titulo: "Orçamentos",
        alinhamento: "direita",
        renderizar: (linha) => numero(IaUtils.formatarInteiro(linha.orcamentos)),
    },
    ...colunasCusto<CustoIaPorEmpresa>(),
    {
        chave: "mensalidade",
        titulo: "Mensalidade",
        alinhamento: "direita",
        renderizar: (linha) => numero(formatarCentavos(linha.mensalidade_centavos)),
    },
    {
        chave: "margem",
        titulo: "Margem",
        alinhamento: "direita",
        renderizar: (linha) => (
            <span className={`${styles.numero} ${linha.margem_brl < 0 ? styles.negativo : styles.positivo}`}>
                {IaUtils.formatarBrl(linha.margem_brl)}
            </span>
        ),
    },
];

const COLUNAS_ORCAMENTO: ColunaTabela<CustoIaPorOrcamento>[] = [
    {
        chave: "numero",
        titulo: "Orçamento",
        renderizar: (linha) => <b>Nº {String(linha.numero).padStart(4, "0")}</b>,
    },
    {
        chave: "empresa",
        titulo: "Cliente",
        renderizar: (linha) => (
            <Link className={styles.linkTabela} to={`/empresas/${linha.empresa_id}`}>
                {linha.empresa}
            </Link>
        ),
    },
    {
        chave: "ultimo_uso_em",
        titulo: "Último uso",
        renderizar: (linha) => numero(IaUtils.formatarDataHora(linha.ultimo_uso_em)),
    },
    {
        chave: "tentativas",
        titulo: "Tentativas",
        alinhamento: "direita",
        renderizar: (linha) =>
            numero(
                linha.fallbacks > 0
                    ? `${IaUtils.formatarInteiro(linha.tentativas)} (${IaUtils.formatarInteiro(linha.fallbacks)} em fallback)`
                    : IaUtils.formatarInteiro(linha.tentativas),
            ),
    },
    {
        chave: "ptax",
        titulo: "PTAX do dia",
        alinhamento: "direita",
        renderizar: (linha) =>
            numero(
                linha.ptax === null || linha.ptax_dia === null
                    ? "-"
                    : `R$ ${IaUtils.formatarPtax(linha.ptax)} (${IaUtils.formatarDiaCompleto(linha.ptax_dia)})`,
            ),
    },
    ...colunasCusto<CustoIaPorOrcamento>(),
];

export default function CustosIa() {
    const mesAtual = IaUtils.obterMesAtual();
    const [mes, setMes] = useState(mesAtual);
    const { data: relatorio, isPending, isFetching, isError, refetch } = useCustosIa({ mes });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const totais = relatorio?.totais;
    const carregando = isPending || isFetching;

    return (
        <div className={styles.pagina}>
            <div className={styles.barraFiltro}>
                <label className={styles.campoMes}>
                    Mês
                    <input
                        type="month"
                        value={mes}
                        max={mesAtual}
                        onChange={(evento) => setMes(evento.target.value || mesAtual)}
                    />
                </label>
                <span className={styles.periodo}>{IaUtils.formatarMes(mes)}, no horário de Brasília</span>
            </div>

            {totais && totais.sem_cotacao > 0 ? (
                <Aviso variante="alerta">
                    {IaUtils.formatarInteiro(totais.sem_cotacao)} tentativa(s) sem cotação do dólar: o custo delas em R$
                    ficou de fora. Confira a sincronização da PTAX na tela Câmbio.
                </Aviso>
            ) : null}

            <div className={styles.indicadores}>
                <CartaoIndicador
                    rotulo="Custo no mês"
                    icone={DollarSign}
                    valor={totais ? IaUtils.formatarBrl(totais.custo_brl) : undefined}
                    detalhe={totais ? IaUtils.formatarUsd(totais.custo_usd) : undefined}
                />
                <CartaoIndicador
                    rotulo="Orçamentos com IA"
                    icone={FileText}
                    valor={totais ? IaUtils.formatarInteiro(totais.orcamentos) : undefined}
                    detalhe={
                        totais && totais.orcamentos > 0
                            ? `${IaUtils.formatarBrl(totais.custo_brl / totais.orcamentos)} por orçamento, em média`
                            : undefined
                    }
                />
                <CartaoIndicador
                    rotulo="Tentativas"
                    icone={Bot}
                    valor={totais ? IaUtils.formatarInteiro(totais.tentativas) : undefined}
                />
                <CartaoIndicador
                    rotulo="Com erro"
                    icone={TriangleAlert}
                    valor={totais ? IaUtils.formatarInteiro(totais.erros) : undefined}
                    detalhe={
                        totais && totais.tentativas > 0
                            ? `${Math.round((totais.erros * 100) / totais.tentativas)}% das tentativas`
                            : undefined
                    }
                />
            </div>

            <LimitesAlertaIaCartao />

            <Cartao titulo="Gasto por dia" subtitulo="Em US$, como os provedores cobram.">
                {relatorio ? (
                    <GraficoGastoDiario dias={relatorio.por_dia} />
                ) : (
                    <div className={styles.esqueletoGrafico} />
                )}
            </Cartao>

            <Cartao
                titulo="Margem por cliente"
                subtitulo="Os 50 clientes que mais gastaram. Margem = mensalidade - custo de IA em R$."
                semEspaco
            >
                <Tabela
                    legenda="Custo de IA por cliente"
                    colunas={COLUNAS_EMPRESA}
                    registros={relatorio?.por_empresa ?? []}
                    chaveRegistro={(linha) => linha.empresa_id}
                    carregando={carregando}
                    textoVazio="Nenhum cliente usou IA neste mês."
                />
            </Cartao>

            <Cartao
                titulo="Custo por orçamento"
                subtitulo="Os 50 orçamentos com uso de IA mais recente no mês, com a PTAX usada na conversão."
                semEspaco
            >
                <Tabela
                    legenda="Custo de IA por orçamento"
                    colunas={COLUNAS_ORCAMENTO}
                    registros={relatorio?.por_orcamento ?? []}
                    chaveRegistro={(linha) => linha.orcamento_id}
                    carregando={carregando}
                    textoVazio="Nenhum orçamento usou IA neste mês."
                />
            </Cartao>

            <Cartao titulo="Por tarefa" semEspaco>
                <Tabela
                    legenda="Custo de IA por tarefa"
                    colunas={COLUNAS_TAREFA}
                    registros={relatorio?.por_tarefa ?? []}
                    chaveRegistro={(linha) => linha.tarefa}
                    carregando={carregando}
                    textoVazio="Nenhum uso neste mês."
                />
            </Cartao>
            <Cartao titulo="Por provedor" subtitulo="Para conferir com a fatura de cada um." semEspaco>
                <Tabela
                    legenda="Custo de IA por provedor"
                    colunas={COLUNAS_PROVEDOR}
                    registros={relatorio?.por_provedor ?? []}
                    chaveRegistro={(linha) => linha.provedor}
                    carregando={carregando}
                    textoVazio="Nenhum uso neste mês."
                />
            </Cartao>

            <Cartao titulo="Por modelo" semEspaco>
                <Tabela
                    legenda="Custo de IA por modelo"
                    colunas={COLUNAS_MODELO}
                    registros={relatorio?.por_modelo ?? []}
                    chaveRegistro={(linha) => `${linha.provedor}:${linha.modelo}`}
                    carregando={carregando}
                    textoVazio="Nenhum uso neste mês."
                />
            </Cartao>
        </div>
    );
}
