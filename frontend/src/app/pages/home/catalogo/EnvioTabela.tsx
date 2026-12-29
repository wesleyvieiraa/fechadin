import type { LeituraTabela } from "@fechadin/shared";
import { Download, FileUp } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";

import Aviso from "../../../components/Aviso";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import { useLerTabela } from "../../../queries/catalogo.queries";
import styles from "../../../styles/ImportacaoCatalogo.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import * as ImportacaoUtils from "./ImportacaoUtils";

/** Lê o arquivo assim que ele é escolhido. */
export default function EnvioTabela({ aoLer }: { aoLer: (leitura: LeituraTabela) => void }) {
    const lerTabela = useLerTabela();
    const [erroArquivo, setErroArquivo] = useState<string | null>(null);
    const idApoio = useId();

    const mensagemErro = erroArquivo ?? (lerTabela.isError ? extrairMensagemErro(lerTabela.error) : null);

    const escolher = (evento: ChangeEvent<HTMLInputElement>) => {
        const arquivo = evento.target.files?.[0];

        if (!arquivo) {
            return;
        }

        const problema = ImportacaoUtils.validarArquivo(arquivo);

        setErroArquivo(problema);
        lerTabela.reset();

        if (!problema) {
            lerTabela.mutate(arquivo, { onSuccess: aoLer });
        }

        evento.target.value = "";
    };

    if (lerTabela.isPending) {
        return <EsqueletoOrcamentos texto="Lendo sua tabela. Pode levar até um minuto..." />;
    }

    return (
        <>
            <p className={styles.apoio}>
                Envie sua tabela de preços e a gente monta o catálogo. Você confere tudo antes de guardar.
            </p>

            {mensagemErro ? <Aviso variante="erro">{mensagemErro}</Aviso> : null}

            <label className={`${styles.area} ds-entrada`}>
                <input
                    type="file"
                    accept={ImportacaoUtils.TIPOS_TABELA}
                    aria-describedby={idApoio}
                    onChange={escolher}
                />
                <FileUp size={36} aria-hidden="true" />
                <strong>Escolher foto ou planilha</strong>
                <span id={idApoio}>PNG, JPG, WebP, Excel (.xlsx) ou CSV, até 10 MB.</span>
            </label>

            <div className={styles.modelo}>
                <p>Não tem a tabela pronta? Preencha o nosso modelo no Excel ou no Google Planilhas e envie aqui.</p>
                <a href={ImportacaoUtils.URL_MODELO} download>
                    <Download size={20} aria-hidden="true" />
                    Baixar modelo
                </a>
            </div>

            <p className={styles.dica}>
                Na foto, pegue a tabela inteira, de frente e com boa luz. Se ela for grande, envie uma parte por vez.
            </p>
        </>
    );
}
