import {
    type Empresa,
    type FiltrosEmpresas,
    formatarDia,
    formatarWaId,
    NOMES_RAMO_ATIVIDADE,
    PermissaoAdmin,
} from "@fechadin/shared";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePode } from "../../../queries/autenticacao.queries";
import { useListaEmpresas } from "../../../queries/empresa.queries";
import styles from "../../../styles/ListaPlanos.module.css";
import CarimbosEmpresa from "./CarimbosEmpresa";
import * as EmpresasUtils from "./EmpresasUtils";
import ModalPrazoTeste from "./ModalPrazoTeste";

const FILTROS_INICIAIS: Omit<FiltrosEmpresas, "busca"> = {
    page: 1,
    rows: 15,
    ordenar_por: "criado_em",
    direcao: "desc",
};

export default function ListaEmpresas() {
    const navegar = useNavigate();
    const pode = usePode();
    const [busca, setBusca] = useState("");
    const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
    const [empresaEditada, setEmpresaEditada] = useState<Empresa | null>(null);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: pagina,
        isPending,
        isFetching,
        isError,
        refetch,
    } = useListaEmpresas({ ...filtros, busca: buscaEstavel });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const colunas: ColunaTabela<Empresa>[] = [
        {
            chave: "nome",
            titulo: "Cliente",
            ordenavel: true,
            renderizar: (empresa) => (
                <>
                    <Link to={`/empresas/${empresa.id}`}>
                        <b>{empresa.nome}</b>
                    </Link>
                    <br />
                    {empresa.email}
                </>
            ),
        },
        { chave: "whatsapp", titulo: "WhatsApp", renderizar: (empresa) => formatarWaId(empresa.wa_id) },
        {
            chave: "ramo",
            titulo: "Ramo",
            renderizar: (empresa) => empresa.ramo_outro ?? NOMES_RAMO_ATIVIDADE[empresa.ramo],
        },
        { chave: "plano", titulo: "Plano", renderizar: (empresa) => empresa.plano_nome },
        {
            chave: "status",
            titulo: "Status",
            renderizar: (empresa) => <CarimbosEmpresa empresa={empresa} />,
        },
        { chave: "teste", titulo: "Teste até", renderizar: EmpresasUtils.descreverFimTeste },
        {
            chave: "criado_em",
            titulo: "Cadastro",
            ordenavel: true,
            renderizar: (empresa) => formatarDia(empresa.criado_em),
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (empresa) => (
                <span className={styles.opcoes}>
                    {empresa.pode_alterar_teste && pode(PermissaoAdmin.ASSINATURA_TESTE) ? (
                        <BotaoIcone
                            rotulo={`Alterar prazo do teste de ${empresa.nome}`}
                            onClick={() => setEmpresaEditada(empresa)}
                        >
                            <CalendarClock size={18} aria-hidden="true" />
                        </BotaoIcone>
                    ) : null}
                    <BotaoIcone rotulo={`Abrir ${empresa.nome}`} onClick={() => navegar(`/empresas/${empresa.id}`)}>
                        <ChevronRight size={18} aria-hidden="true" />
                    </BotaoIcone>
                </span>
            ),
        },
    ];

    return (
        <Cartao semEspaco>
            <Tabela
                legenda="Clientes"
                colunas={colunas}
                registros={pagina?.data ?? []}
                chaveRegistro={(empresa) => empresa.id}
                total={pagina?.total ?? 0}
                pagina={filtros.page}
                porPagina={filtros.rows}
                carregando={isPending || isFetching}
                textoVazio={busca ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda."}
                busca={busca}
                ordenacao={{ coluna: filtros.ordenar_por, direcao: filtros.direcao }}
                aoBuscar={(texto) => {
                    setBusca(texto);
                    setFiltros({ ...filtros, page: 1 });
                }}
                aoOrdenar={({ coluna, direcao }) =>
                    setFiltros({ ...filtros, ordenar_por: coluna === "nome" ? "nome" : "criado_em", direcao })
                }
                aoMudarPagina={(page) => setFiltros({ ...filtros, page })}
                aoMudarPorPagina={(rows) => setFiltros({ ...filtros, page: 1, rows })}
                aoAtualizar={() => void refetch()}
            />

            {empresaEditada ? (
                <ModalPrazoTeste empresa={empresaEditada} aoFechar={() => setEmpresaEditada(null)} />
            ) : null}
        </Cartao>
    );
}
