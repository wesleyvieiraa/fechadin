import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useConfiguracao } from "../../../queries/configuracao.queries";
import FormularioConfiguracao from "./FormularioConfiguracao";

export default function ConfiguracoesPage() {
    const { data: configuracao, isPending, isError, refetch } = useConfiguracao();

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    return <FormularioConfiguracao configuracao={configuracao} />;
}
