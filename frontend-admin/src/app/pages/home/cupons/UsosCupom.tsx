import { formatarDia, PermissaoAdmin, type UsoCupom } from "@fechadin/shared";
import { useState } from "react";
import { Link } from "react-router";

import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { usePode } from "../../../queries/autenticacao.queries";
import { useUsosCupom } from "../../../queries/cupom.queries";
import styles from "../../../styles/Cupons.module.css";

/** Empresas que usaram o cupom, da mais recente para a mais antiga. */
export default function UsosCupom({ cupomId }: { cupomId: string }) {
    const pode = usePode();
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const { data, isPending, isFetching, isError, refetch } = useUsosCupom(cupomId, pagina);

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const colunas: ColunaTabela<UsoCupom>[] = [
        {
            chave: "cliente",
            titulo: "Cliente",
            renderizar: (uso) => {
                if (!uso.empresa_id) {
                    return <span className={styles.apoio}>Conta excluída</span>;
                }

                return pode(PermissaoAdmin.CLIENTES_VISUALIZAR) ? (
                    <Link className={styles.link} to={`/empresas/${uso.empresa_id}`}>
                        {uso.empresa_nome}
                    </Link>
                ) : (
                    uso.empresa_nome
                );
            },
        },
        { chave: "criado_em", titulo: "Usou em", renderizar: (uso) => formatarDia(uso.criado_em) },
        {
            chave: "em_vigor",
            titulo: "Desconto",
            renderizar: (uso) =>
                uso.em_vigor ? <Carimbo rotulo="Em vigor" variante="sucesso" /> : <Carimbo rotulo="Encerrado" />,
        },
    ];

    return (
        <Cartao titulo="Quem usou" semEspaco>
            <Tabela
                legenda="Empresas que usaram o cupom"
                colunas={colunas}
                registros={data?.data ?? []}
                chaveRegistro={(uso) => uso.id}
                total={data?.total ?? 0}
                pagina={pagina.page}
                porPagina={pagina.rows}
                carregando={isPending || isFetching}
                textoVazio="Ninguém usou este cupom ainda."
                aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                aoAtualizar={() => void refetch()}
            />
        </Cartao>
    );
}
