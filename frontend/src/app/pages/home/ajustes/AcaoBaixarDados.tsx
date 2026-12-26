import { Download } from "lucide-react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import { useExportarDados } from "../../../queries/privacidade.queries";
import styles from "../../../styles/PrivacidadeAjustes.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { baixarArquivo } from "../../../utils/baixar-arquivo";
import { montarNomeExportacao } from "./AjustesUtils";

/** Botão que baixa o ZIP da empresa, com o aviso do resultado acima dele. */
export default function AcaoBaixarDados() {
    const exportarDados = useExportarDados();

    const baixar = () => {
        exportarDados.mutate(undefined, {
            onSuccess: (arquivo) => baixarArquivo(arquivo, montarNomeExportacao(new Date())),
        });
    };

    return (
        <>
            {exportarDados.isError ? <Aviso variante="erro">{extrairMensagemErro(exportarDados.error)}</Aviso> : null}
            {exportarDados.isSuccess ? (
                <Aviso variante="sucesso">Pronto. O arquivo está nos downloads do seu aparelho.</Aviso>
            ) : null}

            <Botao variante="secundario" className={styles.acao} carregando={exportarDados.isPending} onClick={baixar}>
                {exportarDados.isPending ? null : <Download size={20} aria-hidden="true" />}
                {exportarDados.isPending ? "Juntando seus dados..." : "Baixar meus dados"}
            </Botao>
        </>
    );
}
