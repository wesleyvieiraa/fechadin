import { montarMetadata } from "../../utils/seo";
import DocumentoEmRevisao from "../_componentes/DocumentoEmRevisao";

export const metadata = montarMetadata({
    titulo: "Termos de uso - FechaDin",
    descricao: "Termos de uso do FechaDin.",
    caminho: "/termos/",
    indexar: false,
});

export default function TermosPage() {
    return <DocumentoEmRevisao titulo="Termos de uso" />;
}
