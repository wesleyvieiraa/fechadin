import { montarMetadata } from "../../utils/seo";
import DocumentoEmRevisao from "../_componentes/DocumentoEmRevisao";

export const metadata = montarMetadata({
    titulo: "Política de privacidade - FechaDin",
    descricao: "Como o FechaDin trata os seus dados.",
    caminho: "/privacidade/",
    indexar: false,
});

export default function PrivacidadePage() {
    return <DocumentoEmRevisao titulo="Política de privacidade" />;
}
