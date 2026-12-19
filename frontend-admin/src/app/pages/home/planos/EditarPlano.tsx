import { PermissaoAdmin } from "@fechadin/shared";
import { useParams } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePode } from "../../../queries/autenticacao.queries";
import { usePlano } from "../../../queries/plano.queries";
import { extrairMensagemErro } from "../../../utils/alerts";
import FormularioPlano from "./FormularioPlano";
import VersoesPlano from "./VersoesPlano";

export default function EditarPlano() {
    const { planoId = "" } = useParams();
    const pode = usePode();
    const { data: plano, isPending, isError, error, refetch } = usePlano(planoId);

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    return (
        <>
            {pode(PermissaoAdmin.PLANOS_EDITAR) ? <FormularioPlano key={plano.versao_atual.id} plano={plano} /> : null}
            <VersoesPlano versoes={plano.versoes} />
        </>
    );
}
