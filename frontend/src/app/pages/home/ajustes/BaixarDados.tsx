import { Download } from "lucide-react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import Folha from "../../../components/Folha";
import { useExportarDados } from "../../../queries/privacidade.queries";
import styles from "../../../styles/PrivacidadeAjustes.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { baixarArquivo } from "../../../utils/baixar-arquivo";
import { montarNomeExportacao } from "./AjustesUtils";

export default function BaixarDados() {
    const exportarDados = useExportarDados();

    const baixar = () => {
        exportarDados.mutate(undefined, {
            onSuccess: (arquivo) => baixarArquivo(arquivo, montarNomeExportacao(new Date())),
        });
    };

    return (
        <Folha titulo="Baixar meus dados">
            <p>Um arquivo ZIP com seu cadastro, clientes, orçamentos e conversas, mais os PDFs, as fotos e o logo.</p>

            {exportarDados.isError ? <Aviso variante="erro">{extrairMensagemErro(exportarDados.error)}</Aviso> : null}
            {exportarDados.isSuccess ? (
                <Aviso variante="sucesso">Pronto. O arquivo está nos downloads do seu aparelho.</Aviso>
            ) : null}

            <Botao variante="secundario" className={styles.acao} carregando={exportarDados.isPending} onClick={baixar}>
                {exportarDados.isPending ? null : <Download size={20} aria-hidden="true" />}
                {exportarDados.isPending ? "Juntando seus dados..." : "Baixar meus dados"}
            </Botao>
        </Folha>
    );
}
