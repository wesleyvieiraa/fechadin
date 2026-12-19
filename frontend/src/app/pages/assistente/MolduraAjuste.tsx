import type { FormEventHandler, ReactNode } from "react";

import Aviso from "../../components/Aviso";
import BarraAcoes from "../../components/BarraAcoes";
import Botao from "../../components/Botao";
import Folha from "../../components/Folha";
import TopoPagina from "../../components/TopoPagina";
import styles from "../../styles/MolduraAjuste.module.css";

const TEXTOS = {
    1: { titulo: "Dados da empresa", folha: "Nome, documento e ramo" },
    2: { titulo: "Contato e endereço", folha: "Como o cliente fala com você" },
    3: { titulo: "Condições", folha: "Já vêm preenchidas em todo orçamento" },
};

type PropsMolduraAjuste = {
    passo: keyof typeof TEXTOS;
    mensagemErro?: string;
    carregando: boolean;
    aoEnviar: FormEventHandler;
    children: ReactNode;
};

/** Formulário de um passo do assistente aberto pelos ajustes: seta de voltar, uma folha e "Salvar". */
export default function MolduraAjuste({ passo, mensagemErro, carregando, aoEnviar, children }: PropsMolduraAjuste) {
    const { titulo, folha } = TEXTOS[passo];

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo={titulo} voltar={{ para: "/ajustes", rotulo: "Voltar para os ajustes" }} />

            <form className={styles.formulario} onSubmit={aoEnviar} noValidate>
                <Folha titulo={folha}>{children}</Folha>

                {mensagemErro ? <Aviso variante="erro">{mensagemErro}</Aviso> : null}

                <BarraAcoes>
                    <Botao type="submit" carregando={carregando}>
                        Salvar
                    </Botao>
                </BarraAcoes>
            </form>
        </div>
    );
}
