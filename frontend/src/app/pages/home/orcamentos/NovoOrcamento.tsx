import { useSearchParams } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useCliente } from "../../../queries/cliente.queries";
import { useEmpresa } from "../../../queries/empresa.queries";
import { useCriarOrcamento } from "../../../queries/orcamento.queries";
import FormularioOrcamento from "./FormularioOrcamento";
import * as OrcamentosUtils from "./OrcamentosUtils";

/**
 * Espera as condições padrão da empresa e, com `?cliente=` na URL, o cadastro dele, que preenchem o formulário.
 * Sem conseguir ler o cliente, o formulário abre sem ele.
 */
export default function NovoOrcamento({ usuarioId }: { usuarioId: string }) {
    const [parametros] = useSearchParams();
    const { data: cliente, isLoading: buscandoCliente } = useCliente(parametros.get("cliente"));
    const { data: empresa, isPending, isError, refetch } = useEmpresa();
    const criarOrcamento = useCriarOrcamento();

    if (isPending || buscandoCliente) {
        return <Carregando />;
    }

    if (isError) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    return (
        <FormularioOrcamento
            key={cliente?.id}
            titulo="Novo orçamento"
            rotuloEnviar="Gerar orçamento"
            rotuloDescartar="Limpar"
            valoresIniciais={OrcamentosUtils.montarValoresIniciais(empresa, cliente)}
            usuarioId={usuarioId}
            nomeRascunho={cliente ? `orcamento-cliente-${cliente.id}` : "orcamento"}
            salvarOrcamento={criarOrcamento}
            voltar={cliente ? { para: `/clientes/${cliente.id}`, rotulo: "Voltar para o cliente" } : undefined}
        />
    );
}
