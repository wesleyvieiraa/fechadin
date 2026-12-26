import Folha from "../../../components/Folha";
import AcaoBaixarDados from "./AcaoBaixarDados";

export default function BaixarDados() {
    return (
        <Folha titulo="Baixar meus dados">
            <p>Um arquivo ZIP com seu cadastro, clientes, orçamentos e conversas, mais os PDFs, as fotos e o logo.</p>

            <AcaoBaixarDados />
        </Folha>
    );
}
