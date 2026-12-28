import type { DadosItemCatalogo } from "@fechadin/shared";
import type { Control } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import CampoTexto from "../../../components/CampoTexto";
import styles from "../../../styles/ModalItemCatalogo.module.css";

/** Campos do item, iguais no cadastro e na conferência da importação. */
export default function CamposItemCatalogo({ controle }: { controle: Control<DadosItemCatalogo> }) {
    return (
        <>
            <CampoTexto
                controle={controle}
                nome="nome"
                rotulo="Nome"
                placeholder="Pintura de parede"
                autoComplete="off"
                maxLength={200}
            />
            <div className={styles.dupla}>
                <CampoNumero
                    controle={controle}
                    nome="preco_centavos"
                    rotulo="Preço"
                    formato="moeda"
                    placeholder="R$ 0,00"
                />
                <CampoTexto
                    controle={controle}
                    nome="unidade"
                    rotulo="Unidade (opcional)"
                    placeholder="m², hora, un"
                    autoComplete="off"
                    maxLength={10}
                />
            </div>
            <CampoTexto
                controle={controle}
                nome="descricao"
                rotulo="Descrição (opcional)"
                placeholder="2 demãos, com material"
                textoApoio="Só para você e para a busca. Não aparece no orçamento."
                autoComplete="off"
                maxLength={500}
            />
        </>
    );
}
