import { useNavigate } from "react-router";

import { useCriarAdministrador } from "../../../queries/acesso.queries";
import FormularioAdministrador from "./FormularioAdministrador";
import ModalSegredo2fa from "./ModalSegredo2fa";

export default function NovoAdministrador() {
    const navegar = useNavigate();
    const criarAdministrador = useCriarAdministrador();

    return (
        <>
            <FormularioAdministrador
                salvando={criarAdministrador.isPending}
                aoSalvar={(dados) => criarAdministrador.mutate(dados)}
            />

            {criarAdministrador.data ? (
                <ModalSegredo2fa
                    segredo={criarAdministrador.data.segredo_2fa}
                    aoFechar={() => navegar("/administradores")}
                />
            ) : null}
        </>
    );
}
