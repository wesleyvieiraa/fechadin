import { StatusContaPagamento, type UsuarioLogado } from "@fechadin/shared";

import Aviso from "../../../../components/Aviso";
import Carregando from "../../../../components/Carregando";
import ErroCarregamento from "../../../../components/ErroCarregamento";
import TopoPagina from "../../../../components/TopoPagina";
import { useEmpresa } from "../../../../queries/empresa.queries";
import { useRecebimento } from "../../../../queries/recebimento.queries";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import FormularioAtivacao from "./FormularioAtivacao";
import ListaTransferencias from "./ListaTransferencias";
import SaldoConta from "./SaldoConta";
import SituacaoConta from "./SituacaoConta";

/** Conta que recebe os pagamentos do link: abertura, situação, saldo e transferências. */
export default function RecebimentosAjustes({ usuario }: { usuario: UsuarioLogado }) {
    const consultaRecebimento = useRecebimento();
    const consultaEmpresa = useEmpresa();
    const { data: recebimento } = consultaRecebimento;
    const { data: empresa } = consultaEmpresa;

    if (!recebimento || !empresa) {
        const tentarNovamente = () => {
            void consultaRecebimento.refetch();
            void consultaEmpresa.refetch();
        };

        return consultaRecebimento.isError || consultaEmpresa.isError ? (
            <ErroCarregamento titulo="Não foi possível abrir os recebimentos" aoTentarNovamente={tentarNovamente} />
        ) : (
            <Carregando />
        );
    }

    const { status, pode_ativar, pendencias, saldo_centavos } = recebimento;

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo="Receber pelo link" voltar={{ para: "/ajustes", rotulo: "Voltar para os ajustes" }} />

            {status === null ? (
                pode_ativar ? (
                    <FormularioAtivacao empresa={empresa} emailConta={usuario.email} />
                ) : (
                    <Aviso>O pagamento pelo link ainda não está disponível para a sua conta.</Aviso>
                )
            ) : null}

            {status === StatusContaPagamento.APROVADA ? (
                <>
                    <SaldoConta
                        saldoCentavos={saldo_centavos}
                        atualizando={consultaRecebimento.isFetching}
                        aoAtualizar={() => void consultaRecebimento.refetch()}
                    />
                    <ListaTransferencias />
                </>
            ) : status !== null ? (
                <SituacaoConta status={status} pendencias={pendencias} />
            ) : null}
        </div>
    );
}
