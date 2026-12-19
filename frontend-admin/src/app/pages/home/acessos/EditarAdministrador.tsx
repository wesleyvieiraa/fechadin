import { useNavigate, useParams } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useAdministrador, useEditarAdministrador } from "../../../queries/acesso.queries";
import { alertaSucesso, extrairMensagemErro } from "../../../utils/alerts";
import FormularioAdministrador from "./FormularioAdministrador";

export default function EditarAdministrador() {
    const navegar = useNavigate();
    const { administradorId = "" } = useParams();
    const { data: administrador, isPending, isError, error, refetch } = useAdministrador(administradorId);
    const editarAdministrador = useEditarAdministrador(administradorId);

    if (isPending) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento mensagem={extrairMensagemErro(error)} aoTentarNovamente={() => void refetch()} />;
    }

    return (
        <FormularioAdministrador
            administrador={administrador}
            salvando={editarAdministrador.isPending}
            aoSalvar={(dados) =>
                editarAdministrador.mutate(dados, {
                    onSuccess: () => {
                        navegar("/administradores");
                        alertaSucesso("Administrador salvo.");
                    },
                })
            }
        />
    );
}
