import { useSearchParams } from "react-router";

import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useCliente } from "../../../queries/cliente.queries";
import { useEmpresa } from "../../../queries/empresa.queries";
import { useCriarOrcamento } from "../../../queries/orcamento.queries";
import { useCostumePagamento } from "../../../queries/recebimento.queries";
import FormularioOrcamento from "./FormularioOrcamento";
import * as OrcamentosUtils from "./OrcamentosUtils";

/**
 * Espera os padrões da empresa, o pagamento de costume e, com `?cliente=` na URL, o cadastro dele, que preenchem o formulário.
 * Sem conseguir ler o cliente, o formulário abre sem ele.
 */
export default function NovoOrcamento({ usuarioId }: { usuarioId: string }) {
    const [parametros] = useSearchParams();
    const { data: cliente, isLoading: buscandoCliente } = useCliente(parametros.get("cliente"));
    const consultaEmpresa = useEmpresa();
    const consultaCostume = useCostumePagamento();
    const criarOrcamento = useCriarOrcamento();

    const { data: empresa } = consultaEmpresa;
    const { data: pagamento } = consultaCostume;

    if (consultaEmpresa.isError || consultaCostume.isError) {
        const tentarNovamente = () => {
            void consultaEmpresa.refetch();
            void consultaCostume.refetch();
        };

        return <ErroCarregamento aoTentarNovamente={tentarNovamente} />;
    }

    if (!empresa || !pagamento || buscandoCliente) {
        return <Carregando />;
    }

    return (
        <FormularioOrcamento
            key={cliente?.id}
            titulo="Novo orçamento"
            rotuloEnviar="Gerar orçamento"
            rotuloDescartar="Limpar"
            valoresIniciais={OrcamentosUtils.montarValoresIniciais(empresa, pagamento, cliente)}
            usuarioId={usuarioId}
            nomeRascunho={cliente ? `orcamento-cliente-${cliente.id}` : "orcamento"}
            podeCobrar={pagamento.pode_cobrar}
            pagamentoDoCostume={pagamento.costume !== null}
            salvarOrcamento={criarOrcamento}
            voltar={cliente ? { para: `/clientes/${cliente.id}`, rotulo: "Voltar para o cliente" } : undefined}
        />
    );
}
