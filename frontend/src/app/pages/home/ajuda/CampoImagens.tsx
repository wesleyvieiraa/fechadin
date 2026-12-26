import { MAXIMO_ANEXOS_ATENDIMENTO, TIPOS_ANEXO_ATENDIMENTO } from "@fechadin/shared";
import { ImagePlus, X } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";

import styles from "../../../styles/CampoImagens.module.css";
import { lerArquivo, validarAnexos } from "./AjudaUtils";

type PropsCampoImagens = {
    /** Imagens como data URL. */
    valor: string[];
    aoMudar: (anexos: string[]) => void;
};

/** Miniaturas das imagens escolhidas e o botão que acrescenta mais. */
export default function CampoImagens({ valor, aoMudar }: PropsCampoImagens) {
    const [erro, setErro] = useState<string | null>(null);
    const idRotulo = useId();
    const idApoio = useId();

    const escolher = async (evento: ChangeEvent<HTMLInputElement>) => {
        const arquivos = [...(evento.target.files ?? [])];
        const problema = validarAnexos(arquivos, valor.length);

        evento.target.value = "";
        setErro(problema);

        if (problema) {
            return;
        }

        try {
            aoMudar([...valor, ...(await Promise.all(arquivos.map(lerArquivo)))]);
        } catch {
            setErro("Não deu para ler essa imagem. Tente outra.");
        }
    };

    const tirar = (posicao: number) => {
        setErro(null);
        aoMudar(valor.filter((_, i) => i !== posicao));
    };

    return (
        <div className={styles.campo}>
            <span id={idRotulo} className={styles.rotulo}>
                Imagens (opcional)
            </span>

            <div className={styles.imagens}>
                {valor.map((anexo, i) => (
                    <span key={`${i}-${anexo.length}`} className={`${styles.miniatura} ds-entrada`}>
                        <img src={anexo} alt={`Imagem ${i + 1}`} />
                        <button type="button" aria-label={`Tirar a imagem ${i + 1}`} onClick={() => tirar(i)}>
                            <X size={18} aria-hidden="true" />
                        </button>
                    </span>
                ))}

                {valor.length < MAXIMO_ANEXOS_ATENDIMENTO ? (
                    <label className={styles.adicionar}>
                        <input
                            type="file"
                            multiple
                            accept={TIPOS_ANEXO_ATENDIMENTO.join(",")}
                            aria-labelledby={idRotulo}
                            aria-describedby={idApoio}
                            onChange={(evento) => void escolher(evento)}
                        />
                        <ImagePlus size={24} aria-hidden="true" />
                        Adicionar
                    </label>
                ) : null}
            </div>

            <span id={idApoio} className={erro ? styles.erro : styles.apoio} role={erro ? "alert" : undefined}>
                {erro ?? "Até 3 imagens em PNG, JPG ou WebP, com 5 MB cada."}
            </span>
        </div>
    );
}
