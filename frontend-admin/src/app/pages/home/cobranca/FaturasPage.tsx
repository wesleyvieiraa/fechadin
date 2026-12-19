import {
    type FaturaAdmin,
    type FiltrosFaturasAdmin,
    formatarCentavos,
    formatarDia,
    PermissaoAdmin,
    SITUACOES_FATURA_ADMIN,
    StatusFatura,
} from "@fechadin/shared";
import { CircleAlert, ExternalLink, Hourglass, Send } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import CartaoIndicador from "../../../components/CartaoIndicador";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaFaturas, useReenviarCobrancaFatura } from "../../../queries/cobranca.queries";
import styles from "../../../styles/Cobranca.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import * as EmpresasUtils from "../empresas/EmpresasUtils";
import * as CobrancaUtils from "./CobrancaUtils";

type Ordenacao = Pick<FiltrosFaturasAdmin, "ordenar_por" | "direcao">;

export default function FaturasPage() {
    const pode = usePode();
    const [parametros, setParametros] = useSearchParams();
    const situacao = CobrancaUtils.lerSituacao(parametros.get("situacao"), SITUACOES_FATURA_ADMIN);
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [ordenacao, setOrdenacao] = useState<Ordenacao>({ ordenar_por: "vencimento", direcao: "desc" });
    const buscaEstavel = useDebounce(busca.trim());
    const reenviarCobranca = useReenviarCobrancaFatura();

    const { data, isPending, isFetching, isError, refetch } = useListaFaturas({
        ...pagina,
        ...ordenacao,
        situacao,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const mudarSituacao = (valor: FiltrosFaturasAdmin["situacao"]) => {
        setParametros(valor === "todas" ? {} : { situacao: valor });
        setPagina({ ...pagina, page: 1 });
    };

    const reenviar = async (fatura: FaturaAdmin) => {
        const confirmado = await confirmar({
            titulo: "Reenviar a cobrança?",
            mensagem: `${fatura.empresa_nome} recebe no WhatsApp o link para pagar ${formatarCentavos(fatura.valor_centavos)}.`,
            textoConfirmar: "Reenviar",
        });

        if (confirmado && fatura.empresa_id) {
            reenviarCobranca.mutate(
                { empresa_id: fatura.empresa_id, fatura_id: fatura.id },
                { onSuccess: () => alertaSucesso("Cobrança reenviada.") },
            );
        }
    };

    const colunas: ColunaTabela<FaturaAdmin>[] = [
        {
            chave: "cliente",
            titulo: "Cliente",
            renderizar: (fatura) =>
                fatura.empresa_id ? (
                    <Link className={styles.linkCliente} to={`/empresas/${fatura.empresa_id}`}>
                        {fatura.empresa_nome}
                    </Link>
                ) : (
                    <span className={styles.apoio}>Conta excluída</span>
                ),
        },
        { chave: "descricao", titulo: "Fatura", renderizar: (fatura) => fatura.descricao },
        {
            chave: "vencimento",
            titulo: "Vencimento",
            ordenavel: true,
            renderizar: (fatura) => {
                const diasAtraso = CobrancaUtils.contarDiasAtraso(fatura);

                return (
                    <>
                        {EmpresasUtils.formatarVencimento(fatura.vencimento)}
                        {diasAtraso > 0 ? (
                            <>
                                <br />
                                <span className={styles.atraso}>
                                    {diasAtraso === 1 ? "há 1 dia" : `há ${diasAtraso} dias`}
                                </span>
                            </>
                        ) : null}
                    </>
                );
            },
        },
        {
            chave: "status",
            titulo: "Status",
            renderizar: (fatura) => <Carimbo {...EmpresasUtils.obterCarimboFatura(fatura)} />,
        },
        {
            chave: "pago_em",
            titulo: "Pago em",
            renderizar: (fatura) => (fatura.pago_em ? formatarDia(fatura.pago_em) : "-"),
        },
        {
            chave: "valor",
            titulo: "Valor",
            ordenavel: true,
            alinhamento: "direita",
            renderizar: (fatura) => <span className={styles.valor}>{formatarCentavos(fatura.valor_centavos)}</span>,
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (fatura) => (
                <span className={styles.opcoes}>
                    {fatura.status === StatusFatura.PENDENTE &&
                    fatura.empresa_id &&
                    pode(PermissaoAdmin.ASSINATURA_REENVIAR_COBRANCA) ? (
                        <BotaoIcone
                            rotulo={`Reenviar ${fatura.descricao} de ${fatura.empresa_nome} no WhatsApp`}
                            disabled={reenviarCobranca.isPending}
                            onClick={() => void reenviar(fatura)}
                        >
                            <Send size={18} aria-hidden="true" />
                        </BotaoIcone>
                    ) : null}
                    <BotaoIcone
                        rotulo={`Abrir ${fatura.descricao} no Asaas`}
                        onClick={() => window.open(fatura.url_pagamento, "_blank", "noopener,noreferrer")}
                    >
                        <ExternalLink size={18} aria-hidden="true" />
                    </BotaoIcone>
                </span>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <div className={styles.indicadores}>
                <button type="button" className={styles.indicador} onClick={() => mudarSituacao("em_aberto")}>
                    <CartaoIndicador
                        rotulo="Em aberto, a vencer"
                        icone={Hourglass}
                        valor={data ? formatarCentavos(data.em_aberto_centavos) : undefined}
                        detalhe={data ? `${data.contagens.em_aberto} fatura(s)` : undefined}
                    />
                </button>
                <button type="button" className={styles.indicador} onClick={() => mudarSituacao("vencida")}>
                    <CartaoIndicador
                        rotulo="Vencidas"
                        icone={CircleAlert}
                        valor={data ? formatarCentavos(data.vencidas_centavos) : undefined}
                        detalhe={data ? `${data.contagens.vencida} fatura(s)` : undefined}
                    />
                </button>
            </div>

            <FiltroSituacao
                rotulo="Situação da fatura"
                opcoes={CobrancaUtils.OPCOES_FATURA}
                valor={situacao}
                contagens={data?.contagens}
                aoMudar={mudarSituacao}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Faturas"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(fatura) => fatura.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhuma fatura encontrada." : "Nenhuma fatura nesta situação."}
                    busca={busca}
                    ordenacao={{ coluna: ordenacao.ordenar_por, direcao: ordenacao.direcao }}
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={({ coluna, direcao }) =>
                        setOrdenacao({ ordenar_por: coluna === "valor" ? "valor" : "vencimento", direcao })
                    }
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>
        </div>
    );
}
