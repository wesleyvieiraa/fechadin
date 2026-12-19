import { SituacaoOrcamento } from "@fechadin/shared";

import ErroCarregamento from "../../../components/ErroCarregamento";
import EsqueletoOrcamentos from "../../../components/EsqueletoOrcamentos";
import TabelaOrcamentos from "../../../components/TabelaOrcamentos";
import TalaoVazio from "../../../components/TalaoVazio";
import { useListaOrcamentos } from "../../../queries/orcamento.queries";

const TOTAL_ULTIMOS = 5;

export default function UltimosOrcamentos() {
    const {
        data: resultado,
        isPending,
        isError,
        refetch,
    } = useListaOrcamentos({
        busca: "",
        situacao: SituacaoOrcamento.TODOS,
        direcao: "desc",
        page: 1,
        rows: TOTAL_ULTIMOS,
    });

    if (isPending) {
        return <EsqueletoOrcamentos linhas={3} />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    return resultado.total === 0 ? <TalaoVazio /> : <TabelaOrcamentos orcamentos={resultado.data} />;
}
