import type { AreaAuditoria, Auditoria, FiltrosAuditorias } from "@fechadin/shared";
import { Eye } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import BotaoIcone from "../../../components/BotaoIcone";
import Carimbo from "../../../components/Carimbo";
import Cartao from "../../../components/Cartao";
import ErroCarregamento from "../../../components/ErroCarregamento";
import FiltroSituacao from "../../../components/FiltroSituacao";
import Tabela, { type ColunaTabela } from "../../../components/Tabela";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaAuditorias } from "../../../queries/auditoria.queries";
import styles from "../../../styles/Auditoria.module.css";
import { formatarDataHora } from "../../../utils/Utils";
import * as AuditoriaUtils from "./AuditoriaUtils";
import ModalDetalhesAuditoria from "./ModalDetalhesAuditoria";

export default function AuditoriaPage() {
    const [parametros, setParametros] = useSearchParams();
    const area = AuditoriaUtils.lerArea(parametros.get("area"));
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState({ page: 1, rows: 15 });
    const [direcao, setDirecao] = useState<FiltrosAuditorias["direcao"]>("desc");
    const [aberta, setAberta] = useState<Auditoria | null>(null);
    const buscaEstavel = useDebounce(busca.trim());

    const { data, isPending, isFetching, isError, refetch } = useListaAuditorias({
        ...pagina,
        direcao,
        ordenar_por: "criado_em",
        area,
        busca: buscaEstavel,
    });

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const mudarArea = (valor: AreaAuditoria) => {
        setParametros(valor === "todas" ? {} : { area: valor });
        setPagina({ ...pagina, page: 1 });
    };

    const colunas: ColunaTabela<Auditoria>[] = [
        {
            chave: "criado_em",
            titulo: "Quando",
            ordenavel: true,
            renderizar: (auditoria) => <span className={styles.data}>{formatarDataHora(auditoria.criado_em)}</span>,
        },
        {
            chave: "administrador",
            titulo: "Administrador",
            renderizar: (auditoria) =>
                auditoria.administrador_nome ?? <span className={styles.apoio}>Conta excluída</span>,
        },
        {
            chave: "acao",
            titulo: "Ação",
            renderizar: (auditoria) => (
                <span className={styles.acao}>
                    <Carimbo rotulo={AuditoriaUtils.ROTULOS_ENTIDADE[auditoria.entidade]} />
                    {AuditoriaUtils.ROTULOS_ACAO[auditoria.acao]}
                </span>
            ),
        },
        {
            chave: "alvo",
            titulo: "Registro",
            renderizar: (auditoria) =>
                auditoria.empresa_id ? (
                    <Link className={styles.link} to={`/empresas/${auditoria.empresa_id}`}>
                        {AuditoriaUtils.descreverAlvo(auditoria)}
                    </Link>
                ) : (
                    <span className={auditoria.alvo_nome ? undefined : styles.apoio}>
                        {AuditoriaUtils.descreverAlvo(auditoria)}
                    </span>
                ),
        },
        {
            chave: "ip",
            titulo: "IP",
            renderizar: (auditoria) => <span className={styles.ip}>{auditoria.ip ?? "-"}</span>,
        },
        {
            chave: "opcoes",
            titulo: "Opções",
            alinhamento: "direita",
            renderizar: (auditoria) => (
                <BotaoIcone rotulo="Ver o que mudou" onClick={() => setAberta(auditoria)}>
                    <Eye size={18} aria-hidden="true" />
                </BotaoIcone>
            ),
        },
    ];

    return (
        <div className={styles.pagina}>
            <FiltroSituacao
                rotulo="Área da ação"
                opcoes={AuditoriaUtils.OPCOES_AREA}
                valor={area}
                contagens={data?.contagens}
                aoMudar={mudarArea}
            />

            <Cartao semEspaco>
                <Tabela
                    legenda="Ações dos administradores"
                    colunas={colunas}
                    registros={data?.data ?? []}
                    chaveRegistro={(auditoria) => auditoria.id}
                    total={data?.total ?? 0}
                    pagina={pagina.page}
                    porPagina={pagina.rows}
                    carregando={isPending || isFetching}
                    textoVazio={busca ? "Nenhuma ação encontrada." : "Nenhuma ação registrada nesta área."}
                    busca={busca}
                    ordenacao={{ coluna: "criado_em", direcao }}
                    aoBuscar={(texto) => {
                        setBusca(texto);
                        setPagina({ ...pagina, page: 1 });
                    }}
                    aoOrdenar={(ordenacao) => setDirecao(ordenacao.direcao)}
                    aoMudarPagina={(page) => setPagina({ ...pagina, page })}
                    aoMudarPorPagina={(rows) => setPagina({ page: 1, rows })}
                    aoAtualizar={() => void refetch()}
                />
            </Cartao>

            {aberta ? <ModalDetalhesAuditoria auditoria={aberta} aoFechar={() => setAberta(null)} /> : null}
        </div>
    );
}
