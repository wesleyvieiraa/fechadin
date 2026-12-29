import { estaEditavel, formatarNumeroOrcamento, StatusOrcamento } from "@fechadin/shared";
import { Navigate, useParams } from "react-router";

import Aviso from "../../../components/Aviso";
import Carregando from "../../../components/Carregando";
import ErroCarregamento from "../../../components/ErroCarregamento";
import { useEditarOrcamento, useOrcamento } from "../../../queries/orcamento.queries";
import { useCostumePagamento } from "../../../queries/recebimento.queries";
import FormularioOrcamento from "./FormularioOrcamento";
import * as OrcamentosUtils from "./OrcamentosUtils";
import RespostaRecebida from "./RespostaRecebida";

/** Parte da versão atual; volta aos detalhes quando o orçamento não aceita mais edição. */
export default function EditarOrcamento({ usuarioId }: { usuarioId: string }) {
    const { orcamentoId = "" } = useParams();
    const { data: orcamento, isPending, refetch } = useOrcamento(orcamentoId);
    const { data: pagamento, isPending: buscandoPagamento } = useCostumePagamento();
    const editarOrcamento = useEditarOrcamento(orcamentoId);

    if (isPending || buscandoPagamento) {
        return <Carregando />;
    }

    if (!orcamento) {
        return <ErroCarregamento aoTentarNovamente={() => void refetch()} />;
    }

    const { status, conteudo, link_publico } = orcamento;
    const urlDetalhes = `/orcamentos/${orcamentoId}`;

    if (!estaEditavel(status, conteudo.valido_ate)) {
        return <Navigate to={urlDetalhes} replace />;
    }

    const clienteRecebeu = link_publico && status !== StatusOrcamento.GERADO;

    return (
        <FormularioOrcamento
            titulo={`Editar ${formatarNumeroOrcamento(conteudo.numero)}`}
            rotuloEnviar="Salvar nova versão"
            rotuloDescartar="Desfazer"
            valoresIniciais={OrcamentosUtils.montarValoresEdicao(conteudo)}
            usuarioId={usuarioId}
            nomeRascunho={`orcamento-${orcamentoId}-v${conteudo.versao}`}
            podeCobrar={pagamento?.pode_cobrar ?? false}
            salvarOrcamento={editarOrcamento}
            voltar={{ para: urlDetalhes, rotulo: "Voltar para o orçamento" }}
        >
            {status === StatusOrcamento.ALTERACAO_SOLICITADA ? <RespostaRecebida orcamento={orcamento} /> : null}
            {clienteRecebeu ? (
                <Aviso>Ao salvar, o link que {conteudo.cliente.nome} recebeu deixa de valer. Envie o novo.</Aviso>
            ) : null}
        </FormularioOrcamento>
    );
}
