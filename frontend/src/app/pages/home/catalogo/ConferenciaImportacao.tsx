import type { LeituraTabela } from "@fechadin/shared";
import { useState } from "react";

import Aviso from "../../../components/Aviso";
import BarraAcoes from "../../../components/BarraAcoes";
import Botao from "../../../components/Botao";
import Paginacao from "../../../components/Paginacao";
import { useImportarCatalogo } from "../../../queries/catalogo.queries";
import styles from "../../../styles/ImportacaoCatalogo.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import * as CatalogoUtils from "./CatalogoUtils";
import EscolhaColunaPreco from "./EscolhaColunaPreco";
import * as ImportacaoUtils from "./ImportacaoUtils";
import LinhasImportacao from "./LinhasImportacao";
import ModalItemImportacao from "./ModalItemImportacao";

type PropsConferenciaImportacao = {
    leitura: LeituraTabela;
    aoTrocarArquivo: () => void;
    /** Recebe o resumo do que foi guardado. */
    aoConcluir: (texto: string) => void;
};

/** Escolha do preço, quando a tabela tem mais de um, e dos itens que vão para o catálogo. */
export default function ConferenciaImportacao({ leitura, aoTrocarArquivo, aoConcluir }: PropsConferenciaImportacao) {
    const temVariosPrecos = leitura.colunas_preco.length > 1;
    const [coluna, setColuna] = useState<number | null>(temVariosPrecos ? null : 0);
    const [itens, setItens] = useState(() => (temVariosPrecos ? [] : ImportacaoUtils.montarItens(leitura, 0)));
    const [pagina, setPagina] = useState(1);
    const [editado, setEditado] = useState<ImportacaoUtils.ItemConferencia | null>(null);
    const [guardados, setGuardados] = useState({ criados: 0, atualizados: 0 });
    const [conflitos, setConflitos] = useState(0);
    const importar = useImportarCatalogo();

    const visiveis = itens.filter((item) => ImportacaoUtils.obterSituacao(item) !== "igual");
    const iguais = itens.length - visiveis.length;
    const semPreco = visiveis.filter(({ preco_centavos }) => preco_centavos === null).length;
    const escolhidos = ImportacaoUtils.listarEscolhidos(visiveis);
    const ultimaPagina = Math.max(1, Math.ceil(visiveis.length / ImportacaoUtils.ITENS_POR_PAGINA));
    const paginaAtual = Math.min(pagina, ultimaPagina);
    const inicio = (paginaAtual - 1) * ImportacaoUtils.ITENS_POR_PAGINA;

    const escolherColuna = (novaColuna: number) => {
        setColuna(novaColuna);
        setItens(ImportacaoUtils.montarItens(leitura, novaColuna));
        setPagina(1);
    };

    const marcar = (ids: number[], marcado: boolean) => {
        setItens((atuais) => atuais.map((item) => (ids.includes(item.id) ? { ...item, marcado } : item)));
    };

    const mudarPagina = (novaPagina: number) => {
        setPagina(novaPagina);
        window.scrollTo(0, 0);
    };

    const guardar = () => {
        importar.mutate(ImportacaoUtils.montarDados(escolhidos), {
            onSuccess: (resultado) => {
                const total = {
                    criados: guardados.criados + resultado.criados,
                    atualizados: guardados.atualizados + resultado.atualizados,
                };

                if (resultado.conflitos.length === 0) {
                    aoConcluir(ImportacaoUtils.descreverResultado(total));

                    return;
                }

                setGuardados(total);
                setConflitos(resultado.conflitos.length);
                setItens(ImportacaoUtils.aplicarResultado(itens, escolhidos, resultado));
                setPagina(1);
                window.scrollTo(0, 0);
            },
        });
    };

    return (
        <>
            {conflitos > 0 ? (
                <Aviso variante="alerta">
                    {ImportacaoUtils.descreverResultado(guardados)}.{" "}
                    {conflitos === 1 ? "1 item não foi guardado" : `${conflitos} itens não foram guardados`} porque o
                    catálogo já tem outro preço. Marque o que você quer trocar.
                </Aviso>
            ) : null}

            {temVariosPrecos && conflitos === 0 ? (
                <EscolhaColunaPreco leitura={leitura} valor={coluna} aoMudar={escolherColuna} />
            ) : null}

            {coluna !== null && visiveis.length === 0 ? (
                <Aviso variante="sucesso">Tudo dessa tabela já está no catálogo, com o mesmo preço.</Aviso>
            ) : null}

            {coluna !== null && visiveis.length > 0 ? (
                <section key={coluna} className={`${styles.conferencia} ds-entrada`}>
                    <div className={styles.resumo}>
                        <h2>Confira os itens</h2>
                        <p role="status">
                            {escolhidos.length.toLocaleString("pt-BR")} de{" "}
                            {CatalogoUtils.descreverTotal(visiveis.length)} para guardar.
                            {iguais > 0 ? ` ${iguais.toLocaleString("pt-BR")} já no catálogo com o mesmo preço.` : ""}
                            {semPreco > 0 ? ` ${semPreco.toLocaleString("pt-BR")} sem preço nessa coluna.` : ""}
                        </p>
                    </div>

                    <LinhasImportacao
                        itens={visiveis.slice(inicio, inicio + ImportacaoUtils.ITENS_POR_PAGINA)}
                        todos={visiveis}
                        disabled={importar.isPending}
                        aoMarcar={marcar}
                        aoEditar={setEditado}
                    />

                    <Paginacao
                        rotulo="Páginas dos itens lidos"
                        resultado={{
                            total: visiveis.length,
                            page: paginaAtual,
                            rows: ImportacaoUtils.ITENS_POR_PAGINA,
                        }}
                        atualizando={importar.isPending}
                        aoMudarPagina={mudarPagina}
                    />
                </section>
            ) : null}

            {importar.isError ? <Aviso variante="erro">{extrairMensagemErro(importar.error)}</Aviso> : null}

            <BarraAcoes className={styles.acoes}>
                <Botao variante="secundario" disabled={importar.isPending} onClick={aoTrocarArquivo}>
                    Trocar arquivo
                </Botao>
                {visiveis.length > 0 ? (
                    <Botao disabled={escolhidos.length === 0} carregando={importar.isPending} onClick={guardar}>
                        {escolhidos.length === 0
                            ? "Marque os itens"
                            : `Guardar ${CatalogoUtils.descreverTotal(escolhidos.length)}`}
                    </Botao>
                ) : null}
            </BarraAcoes>

            {editado ? (
                <ModalItemImportacao
                    item={editado}
                    aoFechar={() => setEditado(null)}
                    aoSalvar={(dados) => {
                        setItens((atuais) =>
                            atuais.map((item) =>
                                item.id === editado.id ? ImportacaoUtils.editarItem(item, dados) : item,
                            ),
                        );
                        setEditado(null);
                    }}
                />
            ) : null}
        </>
    );
}
