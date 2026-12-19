import type { DadosOrcamento } from "@fechadin/shared";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { type Control, useFieldArray } from "react-hook-form";

import Botao from "../../../components/Botao";
import styles from "../../../styles/ItensOrcamento.module.css";
import LinhaItem from "./LinhaItem";
import * as OrcamentosUtils from "./OrcamentosUtils";

export default function ItensOrcamento({ controle }: { controle: Control<DadosOrcamento> }) {
    const { fields, append, remove } = useFieldArray({ control: controle, name: "itens" });
    const referenciaAdicionar = useRef<HTMLButtonElement>(null);

    /** O botão clicado some com o item; o foco segue para "Novo item". */
    const remover = (posicao: number) => {
        remove(posicao);
        referenciaAdicionar.current?.focus();
    };

    return (
        <>
            {fields.map((campo, posicao) => (
                <LinhaItem
                    key={campo.id}
                    controle={controle}
                    posicao={posicao}
                    aoRemover={fields.length > 1 ? () => remover(posicao) : undefined}
                />
            ))}

            <Botao
                ref={referenciaAdicionar}
                variante="secundario"
                className={styles.adicionar}
                onClick={() => append(OrcamentosUtils.ITEM_VAZIO, { focusName: `itens.${fields.length}.descricao` })}
            >
                <Plus size={20} aria-hidden="true" />
                Novo item
            </Botao>
        </>
    );
}
