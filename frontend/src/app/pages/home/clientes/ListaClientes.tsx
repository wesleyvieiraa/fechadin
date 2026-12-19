import type { Cliente } from "@fechadin/shared";
import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import Botao from "../../../components/Botao";
import CampoBusca from "../../../components/CampoBusca";
import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import Paginacao from "../../../components/Paginacao";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaClientes } from "../../../queries/cliente.queries";
import styles from "../../../styles/ListaClientes.module.css";
import * as ClientesUtils from "./ClientesUtils";
import ModalCliente from "./ModalCliente";
import TabelaClientes from "./TabelaClientes";

export default function ListaClientes() {
    const navegar = useNavigate();
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState(1);
    const [cadastrando, setCadastrando] = useState(false);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: resultado,
        isPending,
        isError,
        isPlaceholderData,
        refetch,
    } = useListaClientes({
        busca: buscaEstavel,
        direcao: "asc",
        page: pagina,
        rows: ClientesUtils.CLIENTES_POR_PAGINA,
    });

    const semClientes = !busca && !buscaEstavel && resultado?.total === 0 && !isPlaceholderData;

    const buscar = (texto: string) => {
        setBusca(texto);
        setPagina(1);
    };

    const mudarPagina = (novaPagina: number) => {
        setPagina(novaPagina);
        window.scrollTo(0, 0);
    };

    const abrir = ({ id }: Cliente) => void navegar(`/clientes/${id}`);

    const botaoNovo = (
        <Botao onClick={() => setCadastrando(true)}>
            <Plus size={20} aria-hidden="true" />
            Novo cliente
        </Botao>
    );

    const renderizarResultado = () => {
        if (isPending) {
            return <EsqueletoOrcamentos texto="Buscando seus clientes..." />;
        }

        if (isError) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        if (resultado.total === 0) {
            return (
                <p key={buscaEstavel} className={`${styles.semResultado} ds-entrada`} role="status">
                    Nenhum cliente encontrado para "{buscaEstavel}". Confira o nome ou o telefone.
                </p>
            );
        }

        return (
            <div
                className={`${styles.resultado} ${isPlaceholderData ? styles.atualizando : ""}`}
                aria-busy={isPlaceholderData}
            >
                <p className={styles.contagem} role="status">
                    {ClientesUtils.descreverTotalClientes(resultado.total)}
                </p>
                <TabelaClientes clientes={resultado.data} />
                <Paginacao
                    rotulo="Páginas de clientes"
                    resultado={resultado}
                    atualizando={isPlaceholderData}
                    aoMudarPagina={mudarPagina}
                />
            </div>
        );
    };

    return (
        <div className={styles.pagina}>
            <div className={styles.cabecalho}>
                <h1>Clientes</h1>
                {semClientes ? null : botaoNovo}
            </div>

            {semClientes ? (
                <section className={`${styles.vazio} ds-entrada`}>
                    <span className={styles.icone}>
                        <Users size={36} aria-hidden="true" />
                    </span>
                    <h2>Nenhum cliente ainda</h2>
                    <p>Quem recebe um orçamento entra aqui sozinho. Se preferir, cadastre antes.</p>
                    {botaoNovo}
                </section>
            ) : (
                <>
                    <CampoBusca rotulo="Buscar cliente" placeholder="Nome ou telefone" valor={busca} aoMudar={buscar} />
                    {renderizarResultado()}
                </>
            )}

            {cadastrando ? <ModalCliente aoFechar={() => setCadastrando(false)} aoSalvar={abrir} /> : null}
        </div>
    );
}
