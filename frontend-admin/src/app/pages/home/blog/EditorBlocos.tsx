import { type BlocoPost, type DadosPost, NOMES_TIPO_BLOCO_POST, TipoBlocoPost } from "@fechadin/shared";
import { ArrowDown, ArrowUp, Link2, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { type Control, type FieldError, type Merge, useController } from "react-hook-form";

import Botao from "../../../components/Botao";
import BotaoIcone from "../../../components/BotaoIcone";
import styles from "../../../styles/EditorBlocos.module.css";
import ModalLink from "./ModalLink";

const TIPOS = Object.values(TipoBlocoPost);

const ehLista = (tipo: TipoBlocoPost) => tipo === TipoBlocoPost.LISTA || tipo === TipoBlocoPost.PASSOS;

const lerTexto = (bloco: BlocoPost) => ("itens" in bloco ? bloco.itens.join("\n") : bloco.texto);

const montarBloco = (tipo: TipoBlocoPost, texto: string): BlocoPost => {
    return tipo === TipoBlocoPost.LISTA || tipo === TipoBlocoPost.PASSOS
        ? { tipo, itens: texto.split("\n") }
        : { tipo, texto };
};

/** Primeira mensagem dentro do erro de um bloco, que pode estar no texto ou em um item. */
const extrairMensagem = (erro: unknown): string | undefined => {
    if (typeof erro !== "object" || erro === null) {
        return undefined;
    }

    if ("message" in erro && typeof erro.message === "string") {
        return erro.message;
    }

    for (const [chave, filho] of Object.entries(erro)) {
        const mensagem = chave === "ref" ? undefined : extrairMensagem(filho);

        if (mensagem) {
            return mensagem;
        }
    }

    return undefined;
};

type LinkAberto = { posicao: number; inicio: number; fim: number };

/** Texto do post em blocos: cada um tem tipo, ordem e, menos no subtítulo, links para páginas do site. */
export default function EditorBlocos({ controle }: { controle: Control<DadosPost> }) {
    const { field, fieldState } = useController({ control: controle, name: "blocos" });
    const referencia = useRef<HTMLOListElement>(null);
    const [linkAberto, setLinkAberto] = useState<LinkAberto | null>(null);
    const blocos: BlocoPost[] = field.value;
    const erro = fieldState.error as Merge<FieldError, unknown[]> | undefined;
    const mensagemGeral = typeof erro?.message === "string" ? erro.message : erro?.root?.message;

    const trocar = (posicao: number, bloco: BlocoPost) => {
        field.onChange(blocos.map((atual, indice) => (indice === posicao ? bloco : atual)));
    };

    const mover = (posicao: number, destino: number) => {
        const novos = [...blocos];
        const [bloco] = novos.splice(posicao, 1);

        novos.splice(destino, 0, bloco!);
        field.onChange(novos);
    };

    const incluir = (posicao: number) => {
        field.onChange(blocos.toSpliced(posicao, 0, { tipo: TipoBlocoPost.PARAGRAFO, texto: "" }));
        // O campo novo só existe depois da próxima pintura.
        window.setTimeout(() => referencia.current?.querySelectorAll("textarea")[posicao]?.focus());
    };

    const abrirLink = (posicao: number) => {
        const campo = referencia.current?.querySelectorAll("textarea")[posicao];

        setLinkAberto({ posicao, inicio: campo?.selectionStart ?? 0, fim: campo?.selectionEnd ?? 0 });
    };

    const aplicarLink = (caminho: string, rotulo: string) => {
        const { posicao, inicio, fim } = linkAberto!;
        const bloco = blocos[posicao]!;
        const texto = lerTexto(bloco);

        trocar(posicao, montarBloco(bloco.tipo, `${texto.slice(0, inicio)}[${rotulo}](${caminho})${texto.slice(fim)}`));
        setLinkAberto(null);
    };

    return (
        <div className={styles.editor}>
            <ol ref={referencia} className={styles.blocos}>
                {blocos.map((bloco, posicao) => {
                    const lista = ehLista(bloco.tipo);
                    const mensagem = extrairMensagem((erro as unknown[] | undefined)?.[posicao]);
                    const nome = `Bloco ${posicao + 1}`;

                    return (
                        <li key={posicao} className={styles.bloco} data-tipo={bloco.tipo}>
                            <div className={styles.barra}>
                                <select
                                    className={styles.tipo}
                                    aria-label={`Tipo do bloco ${posicao + 1}`}
                                    value={bloco.tipo}
                                    onChange={(evento) =>
                                        trocar(
                                            posicao,
                                            montarBloco(evento.target.value as TipoBlocoPost, lerTexto(bloco)),
                                        )
                                    }
                                >
                                    {TIPOS.map((tipo) => (
                                        <option key={tipo} value={tipo}>
                                            {NOMES_TIPO_BLOCO_POST[tipo]}
                                        </option>
                                    ))}
                                </select>

                                <span className={styles.acoes}>
                                    {bloco.tipo === TipoBlocoPost.SUBTITULO ? null : (
                                        <BotaoIcone
                                            rotulo={`Inserir link no bloco ${posicao + 1}`}
                                            onClick={() => abrirLink(posicao)}
                                        >
                                            <Link2 size={18} aria-hidden="true" />
                                        </BotaoIcone>
                                    )}
                                    <BotaoIcone
                                        rotulo={`Subir o bloco ${posicao + 1}`}
                                        disabled={posicao === 0}
                                        onClick={() => mover(posicao, posicao - 1)}
                                    >
                                        <ArrowUp size={18} aria-hidden="true" />
                                    </BotaoIcone>
                                    <BotaoIcone
                                        rotulo={`Descer o bloco ${posicao + 1}`}
                                        disabled={posicao === blocos.length - 1}
                                        onClick={() => mover(posicao, posicao + 1)}
                                    >
                                        <ArrowDown size={18} aria-hidden="true" />
                                    </BotaoIcone>
                                    <BotaoIcone
                                        rotulo={`Remover o bloco ${posicao + 1}`}
                                        variante="perigo"
                                        disabled={blocos.length === 1}
                                        onClick={() => field.onChange(blocos.toSpliced(posicao, 1))}
                                    >
                                        <Trash2 size={18} aria-hidden="true" />
                                    </BotaoIcone>
                                </span>
                            </div>

                            <textarea
                                className={styles.texto}
                                aria-label={lista ? `${nome}, um item por linha` : nome}
                                aria-invalid={Boolean(mensagem)}
                                placeholder={lista ? "Um item por linha" : "Escreva aqui"}
                                rows={bloco.tipo === TipoBlocoPost.SUBTITULO ? 1 : 3}
                                value={lerTexto(bloco)}
                                onChange={(evento) => trocar(posicao, montarBloco(bloco.tipo, evento.target.value))}
                                onBlur={() => {
                                    if ("itens" in bloco) {
                                        const itens = bloco.itens.filter((item) => item.trim());

                                        trocar(posicao, { ...bloco, itens: itens.length > 0 ? itens : [""] });
                                    }

                                    field.onBlur();
                                }}
                            />

                            {mensagem ? <span className={styles.erro}>{mensagem}</span> : null}

                            <button
                                type="button"
                                className={styles.incluir}
                                aria-label={`Incluir bloco depois do ${posicao + 1}`}
                                title="Incluir bloco aqui"
                                onClick={() => incluir(posicao + 1)}
                            >
                                <Plus size={16} aria-hidden="true" />
                            </button>
                        </li>
                    );
                })}
            </ol>

            {mensagemGeral ? (
                <span className={styles.erro} role="alert">
                    {mensagemGeral}
                </span>
            ) : null}

            <Botao variante="secundario" onClick={() => incluir(blocos.length)}>
                <Plus size={18} aria-hidden="true" />
                Incluir bloco
            </Botao>

            {linkAberto ? (
                <ModalLink
                    textoSelecionado={lerTexto(blocos[linkAberto.posicao]!).slice(linkAberto.inicio, linkAberto.fim)}
                    aoEscolher={aplicarLink}
                    aoFechar={() => setLinkAberto(null)}
                />
            ) : null}
        </div>
    );
}
