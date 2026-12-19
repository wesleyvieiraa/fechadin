import { escolherCorTexto, TIPOS_LOGO } from "@fechadin/shared";
import { type ChangeEvent, useId, useState } from "react";

import Botao from "./Botao";
import { useEnviarLogo, useExcluirLogo } from "../queries/empresa.queries";
import styles from "../styles/CampoLogo.module.css";
import { extrairMensagemErro } from "../utils/alerts";
import { validarArquivoLogo } from "../utils/Utils";

type PropsCampoLogo = {
    logoUrl: string | null;
    iniciais: string;
    cor: string;
    /** Recebe a cor que a API tirou da imagem; `null` sem cor ou sem logo. */
    aoMudar: (corSugerida: string | null) => void;
};

/** Envia o logo assim que o arquivo é escolhido, sem esperar o restante do formulário. */
export default function CampoLogo({ logoUrl, iniciais, cor, aoMudar }: PropsCampoLogo) {
    const enviarLogo = useEnviarLogo();
    const excluirLogo = useExcluirLogo();
    const [erroArquivo, setErroArquivo] = useState<string | null>(null);
    const idRotulo = useId();
    const idApoio = useId();

    const erroApi = enviarLogo.error ?? excluirLogo.error;
    const mensagemErro = erroArquivo ?? (erroApi ? extrairMensagemErro(erroApi) : null);
    const ocupado = enviarLogo.isPending || excluirLogo.isPending;

    const escolher = (evento: ChangeEvent<HTMLInputElement>) => {
        const arquivo = evento.target.files?.[0];

        if (!arquivo) {
            return;
        }

        const problema = validarArquivoLogo(arquivo);

        setErroArquivo(problema);
        enviarLogo.reset();
        excluirLogo.reset();

        if (!problema) {
            enviarLogo.mutate(arquivo, { onSuccess: ({ cor_sugerida }) => aoMudar(cor_sugerida) });
        }

        evento.target.value = "";
    };

    const excluir = () => {
        setErroArquivo(null);
        enviarLogo.reset();
        excluirLogo.mutate(undefined, { onSuccess: () => aoMudar(null) });
    };

    return (
        <div className={styles.campo}>
            <span id={idRotulo} className={styles.rotulo}>
                Logo (opcional)
            </span>

            <label className={styles.area} aria-busy={ocupado}>
                <input
                    type="file"
                    accept={TIPOS_LOGO.join(",")}
                    disabled={ocupado}
                    aria-labelledby={idRotulo}
                    aria-describedby={idApoio}
                    onChange={escolher}
                />
                {logoUrl ? (
                    <img src={logoUrl} alt="Logo atual" className={styles.imagem} />
                ) : (
                    <span
                        className={styles.iniciais}
                        style={{ backgroundColor: cor, color: escolherCorTexto(cor) }}
                        aria-hidden="true"
                    >
                        {iniciais}
                    </span>
                )}
                <span className={styles.acao}>
                    {enviarLogo.isPending ? "Enviando..." : logoUrl ? "Trocar imagem" : "Escolher imagem"}
                </span>
            </label>

            <span
                id={idApoio}
                className={mensagemErro ? styles.erro : styles.apoio}
                role={mensagemErro ? "alert" : undefined}
            >
                {mensagemErro ?? "PNG, JPG ou WebP, até 10 MB. A gente recorta a sobra em volta."}
            </span>

            {logoUrl ? (
                <Botao variante="texto" className={styles.excluir} disabled={ocupado} onClick={excluir}>
                    Tirar logo
                </Botao>
            ) : null}
        </div>
    );
}
