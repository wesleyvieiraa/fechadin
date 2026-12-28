import { formatarCentavos } from "@fechadin/shared";
import { Pencil } from "lucide-react";

import styles from "../../../styles/LinhasImportacao.module.css";
import * as CatalogoUtils from "./CatalogoUtils";
import * as ImportacaoUtils from "./ImportacaoUtils";

type PropsLinhasImportacao = {
    /** Os da página atual. */
    itens: ImportacaoUtils.ItemConferencia[];
    /** Os de todas as páginas, que o "marcar todos" alcança. */
    todos: ImportacaoUtils.ItemConferencia[];
    disabled: boolean;
    aoMarcar: (ids: number[], marcado: boolean) => void;
    aoEditar: (item: ImportacaoUtils.ItemConferencia) => void;
};

const descreverNota = ({ nome, existente, repetido }: ImportacaoUtils.ItemConferencia): string => {
    const outroNome = existente && existente.nome !== nome ? `No catálogo: ${existente.nome}` : "";

    return [repetido ? "Repetido na tabela, com outro preço" : "", outroNome].filter(Boolean).join(". ");
};

/** Itens lidos com a caixa de marcar, o preço de antes quando ele muda e o botão de editar. */
export default function LinhasImportacao({ itens, todos, disabled, aoMarcar, aoEditar }: PropsLinhasImportacao) {
    const marcaveis = todos.filter(({ preco_centavos }) => preco_centavos !== null);
    const marcados = marcaveis.filter(({ marcado }) => marcado).length;
    const todosMarcados = marcaveis.length > 0 && marcados === marcaveis.length;

    return (
        <div className={styles.quadro}>
            <label className={styles.todos}>
                <input
                    ref={(elemento) => {
                        if (elemento) {
                            elemento.indeterminate = marcados > 0 && !todosMarcados;
                        }
                    }}
                    type="checkbox"
                    checked={todosMarcados}
                    disabled={disabled || marcaveis.length === 0}
                    onChange={() =>
                        aoMarcar(
                            marcaveis.map(({ id }) => id),
                            !todosMarcados,
                        )
                    }
                />
                Marcar todos
            </label>

            <ul className={styles.linhas}>
                {itens.map((item) => {
                    const situacao = ImportacaoUtils.obterSituacao(item);
                    const detalhe = CatalogoUtils.descreverDetalhe(item);
                    const nota = descreverNota(item);

                    return (
                        <li key={item.id}>
                            <label className={styles.linha}>
                                <input
                                    type="checkbox"
                                    checked={item.marcado && situacao !== "sem_preco"}
                                    disabled={disabled || situacao === "sem_preco"}
                                    onChange={(evento) => aoMarcar([item.id], evento.target.checked)}
                                />
                                <span className={styles.texto}>
                                    <strong>{item.nome}</strong>
                                    {detalhe ? <span className={styles.detalhe}>{detalhe}</span> : null}
                                    {nota ? <span className={styles.nota}>{nota}</span> : null}
                                </span>
                                <span className={styles.precos}>
                                    {situacao === "atualizar" ? (
                                        <span className={styles.precoAtual}>
                                            Hoje {formatarCentavos(item.existente!.preco_centavos)}
                                        </span>
                                    ) : null}
                                    {item.preco_centavos === null ? (
                                        <span className={styles.semPreco}>Sem preço</span>
                                    ) : (
                                        <strong>{formatarCentavos(item.preco_centavos)}</strong>
                                    )}
                                </span>
                            </label>
                            <button
                                type="button"
                                className={styles.editar}
                                aria-label={`Editar ${item.nome}`}
                                title="Editar"
                                disabled={disabled}
                                onClick={() => aoEditar(item)}
                            >
                                <Pencil size={18} aria-hidden="true" />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
