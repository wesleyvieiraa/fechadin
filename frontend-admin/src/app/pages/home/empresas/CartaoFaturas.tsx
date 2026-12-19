import { type Fatura, type FiltrosFaturas, formatarCentavos, PermissaoAdmin, StatusFatura } from "@fechadin/shared";
import { ExternalLink, Send } from "lucide-react";
import { useState } from "react";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { usePode } from "../../../queries/autenticacao.queries";
import { useFaturasEmpresa, useReenviarCobranca } from "../../../queries/empresa.queries";
import styles from "../../../styles/ListaPlanos.module.css";
import { alertaSucesso, confirmar } from "../../../utils/alerts";
import * as EmpresasUtils from "./EmpresasUtils";

export default function CartaoFaturas({ empresaId }: { empresaId: string }) {
    const pode = usePode();
    const [filtros, setFiltros] = useState<FiltrosFaturas>({ page: 1, rows: 15 });
    const { data: pagina, isPending, isFetching, isError, refetch } = useFaturasEmpresa(empresaId, filtros);
    const reenviarCobranca = useReenviarCobranca(empresaId);

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const reenviar = async (fatura: Fatura) => {
        const confirmado = await confirmar({
            titulo: "Reenviar a cobrança?",
            mensagem: `O cliente recebe no WhatsApp o link para pagar ${formatarCentavos(fatura.valor_centavos)}.`,
            textoConfirmar: "Reenviar",
        });

        if (confirmado) {
            reenviarCobranca.mutate(fatura.id, { onSuccess: () => alertaSucesso("Cobrança reenviada.") });
        }
    };

    const colunas: ColunaTabela<Fatura>[] = [
        { chave: "descricao", titulo: "Fatura", renderizar: ({ descricao }) => <b>{descricao}</b> },
        {
            chave: "vencimento",
            titulo: "Vencimento",
            renderizar: ({ vencimento }) => EmpresasUtils.formatarVencimento(vencimento),
        },
        {
            chave: "status",
            titulo: "Status",
            renderizar: (fatura) => <Carimbo {...EmpresasUtils.obterCarimboFatura(fatura)} />,
        },
        {
            chave: "valor",
            titulo: "Valor",
            alinhamento: "direita",
            renderizar: ({ valor_centavos }) => formatarCentavos(valor_centavos),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (fatura) => (
                <span className={styles.opcoes}>
                    {fatura.status === StatusFatura.PENDENTE && pode(PermissaoAdmin.ASSINATURA_REENVIAR_COBRANCA) ? (
                        <BotaoIcone
                            rotulo={`Reenviar ${fatura.descricao} no WhatsApp`}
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
        <Cartao titulo="Faturas" semEspaco>
            <Tabela
                legenda="Faturas"
                colunas={colunas}
                registros={pagina?.data ?? []}
                chaveRegistro={({ id }) => id}
                total={pagina?.total ?? 0}
                pagina={filtros.page}
                porPagina={filtros.rows}
                carregando={isPending || isFetching}
                textoVazio="Nenhuma fatura ainda."
                aoMudarPagina={(page) => setFiltros({ ...filtros, page })}
                aoMudarPorPagina={(rows) => setFiltros({ page: 1, rows })}
                aoAtualizar={() => void refetch()}
            />
        </Cartao>
    );
}
