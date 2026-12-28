import type { ItemCatalogo } from "@fechadin/shared";
import { FileUp, Plus, Tags } from "lucide-react";
import { useState } from "react";

import Botao from "../../../components/Botao";
import CampoBusca from "../../../components/CampoBusca";
import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import LinkBotao from "../../../components/LinkBotao";
import Paginacao from "../../../components/Paginacao";
import { useDebounce } from "../../../hooks/useDebounce";
import { useListaCatalogo } from "../../../queries/catalogo.queries";
import styles from "../../../styles/ListaCatalogo.module.css";
import * as CatalogoUtils from "./CatalogoUtils";
import LinhasCatalogo from "./LinhasCatalogo";
import ModalExcluirItem from "./ModalExcluirItem";
import ModalItemCatalogo from "./ModalItemCatalogo";
import TopoCatalogo from "./TopoCatalogo";

type JanelaCatalogo = { tipo: "novo" } | { tipo: "editar" | "excluir"; item: ItemCatalogo };

export default function ListaCatalogo() {
    const [busca, setBusca] = useState("");
    const [pagina, setPagina] = useState(1);
    const [janela, setJanela] = useState<JanelaCatalogo | null>(null);
    const buscaEstavel = useDebounce(busca.trim());

    const {
        data: resultado,
        isPending,
        isError,
        isPlaceholderData,
        refetch,
    } = useListaCatalogo({
        busca: buscaEstavel,
        direcao: "asc",
        page: pagina,
        rows: CatalogoUtils.ITENS_POR_PAGINA,
    });

    const total = resultado?.total ?? 0;
    const ultimaPagina = Math.max(1, Math.ceil(total / CatalogoUtils.ITENS_POR_PAGINA));
    const passouDoFim = resultado !== undefined && !isPlaceholderData && pagina > ultimaPagina;
    const vazio = !busca && !buscaEstavel && resultado?.total === 0 && !isPlaceholderData;

    // Excluir o único item da última página deixa a página atual fora da lista.
    if (passouDoFim) {
        setPagina(ultimaPagina);
    }

    const buscar = (texto: string) => {
        setBusca(texto);
        setPagina(1);
    };

    const mudarPagina = (novaPagina: number) => {
        setPagina(novaPagina);
        window.scrollTo(0, 0);
    };

    const fechar = () => setJanela(null);

    const botaoNovo = (
        <Botao onClick={() => setJanela({ tipo: "novo" })}>
            <Plus size={20} aria-hidden="true" />
            Novo item
        </Botao>
    );

    const linkImportar = (
        <LinkBotao variante="secundario" para="/catalogo/importar" className={styles.importar}>
            <FileUp size={20} aria-hidden="true" />
            Importar tabela
        </LinkBotao>
    );

    const renderizarResultado = () => {
        if (isPending || passouDoFim) {
            return <EsqueletoOrcamentos texto="Buscando seu catálogo..." />;
        }

        if (isError) {
            return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
        }

        if (total === 0) {
            return (
                <p key={buscaEstavel} className={`${styles.semResultado} ds-entrada`} role="status">
                    Nenhum item encontrado para "{buscaEstavel}". Tente outra palavra do nome ou da descrição.
                </p>
            );
        }

        return (
            <div
                className={`${styles.resultado} ${isPlaceholderData ? styles.atualizando : ""}`}
                aria-busy={isPlaceholderData}
            >
                <p className={styles.contagem} role="status">
                    {CatalogoUtils.descreverTotal(total)}
                </p>
                <LinhasCatalogo itens={resultado.data} aoAbrir={(item) => setJanela({ tipo: "editar", item })} />
                <Paginacao
                    rotulo="Páginas do catálogo"
                    resultado={resultado}
                    atualizando={isPlaceholderData}
                    aoMudarPagina={mudarPagina}
                />
            </div>
        );
    };

    return (
        <div className={styles.pagina}>
            <TopoCatalogo>
                {vazio ? null : (
                    <>
                        {linkImportar}
                        {botaoNovo}
                    </>
                )}
            </TopoCatalogo>

            {vazio ? (
                <section className={`${styles.vazio} ds-entrada`}>
                    <span className={styles.icone}>
                        <Tags size={36} aria-hidden="true" />
                    </span>
                    <h2>Guarde seus preços aqui</h2>
                    <p>
                        Depois é só falar o serviço no áudio e o preço entra sozinho. Já tem uma tabela de preços? Envie
                        a foto ou a planilha e confira antes de guardar.
                    </p>
                    <div className={styles.acoesVazio}>
                        {botaoNovo}
                        {linkImportar}
                    </div>
                </section>
            ) : (
                <>
                    <p className={styles.apoio}>
                        O FechaDin usa esses preços quando você só fala o serviço no WhatsApp.
                    </p>
                    <CampoBusca rotulo="Buscar item" placeholder="Nome ou descrição" valor={busca} aoMudar={buscar} />
                    {renderizarResultado()}
                </>
            )}

            {janela?.tipo === "novo" ? <ModalItemCatalogo aoFechar={fechar} /> : null}
            {janela?.tipo === "editar" ? (
                <ModalItemCatalogo
                    item={janela.item}
                    aoFechar={fechar}
                    aoExcluir={() => setJanela({ tipo: "excluir", item: janela.item })}
                />
            ) : null}
            {janela?.tipo === "excluir" ? <ModalExcluirItem item={janela.item} aoFechar={fechar} /> : null}
        </div>
    );
}
