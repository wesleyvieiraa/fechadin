import type { LeituraTabela } from "@fechadin/shared";
import { CircleCheck } from "lucide-react";
import { useState } from "react";

import LinkBotao from "../../../components/LinkBotao";
import Botao from "../../../components/Botao";
import TopoPagina from "../../../components/TopoPagina";
import styles from "../../../styles/ImportacaoCatalogo.module.css";
import ConferenciaImportacao from "./ConferenciaImportacao";
import EnvioTabela from "./EnvioTabela";

type EtapaImportacao =
    { tipo: "envio" } | { tipo: "conferencia"; leitura: LeituraTabela } | { tipo: "fim"; texto: string };

/** Envio do arquivo, conferência dos itens lidos e resultado, um depois do outro. */
export default function ImportacaoCatalogo() {
    const [etapa, setEtapa] = useState<EtapaImportacao>({ tipo: "envio" });

    const recomecar = () => setEtapa({ tipo: "envio" });

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo="Importar tabela" voltar={{ para: "/catalogo", rotulo: "Voltar para o catálogo" }} />

            {etapa.tipo === "envio" ? (
                <EnvioTabela aoLer={(leitura) => setEtapa({ tipo: "conferencia", leitura })} />
            ) : null}

            {etapa.tipo === "conferencia" ? (
                <ConferenciaImportacao
                    leitura={etapa.leitura}
                    aoTrocarArquivo={recomecar}
                    aoConcluir={(texto) => setEtapa({ tipo: "fim", texto })}
                />
            ) : null}

            {etapa.tipo === "fim" ? (
                <section className={`${styles.fim} ds-entrada`} role="status">
                    <CircleCheck size={48} aria-hidden="true" />
                    <h2>Catálogo em dia</h2>
                    <p>{etapa.texto}. Agora é só falar o serviço no WhatsApp que o preço entra sozinho.</p>
                    <LinkBotao para="/catalogo">Ver catálogo</LinkBotao>
                    <Botao variante="secundario" onClick={recomecar}>
                        Importar outra tabela
                    </Botao>
                </section>
            ) : null}
        </div>
    );
}
