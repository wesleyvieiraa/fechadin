import { useParams } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { usePerfis } from "../../../queries/acesso.queries";
import { extrairMensagemErro } from "../../../utils/alerts";
import FormularioPerfil from "./FormularioPerfil";

export default function EditarPerfil() {
    const { perfilId } = useParams();
    const { data: perfis, isPending, isError, error, refetch } = usePerfis();

    if (isPending) {
        return <Carregando />;
    }

    const perfil = perfis?.find(({ id }) => id === perfilId);

    if (isError || !perfil) {
        return (
            <ErroCarregamento
                mensagem={isError ? extrairMensagemErro(error) : "Perfil de acesso não encontrado."}
                aoTentarNovamente={() => void refetch()}
            />
        );
    }

    return <FormularioPerfil key={perfil.id} perfil={perfil} />;
}
