import { estaFechado, type OrcamentoPublico, StatusOrcamento } from "@fechadin/shared";
import { Check } from "lucide-react";
import { useState } from "react";

import Aviso from "../../components/Aviso";
import Botao from "../../components/Botao";
import styles from "../../styles/RespostaCliente.module.css";
import OrcamentoAprovado from "./OrcamentoAprovado";
import PainelAlteracao from "./PainelAlteracao";
import PagamentoCliente from "./PagamentoCliente";
import PainelAprovacao from "./PainelAprovacao";

type PropsRespostaCliente = {
    token: string;
    orcamento: Extract<OrcamentoPublico, { situacao: "disponivel" }>;
    previa: boolean;
};

/** Aprovar ou pedir alteração; cada botão abre o seu formulário no lugar da barra. */
export default function RespostaCliente({ token, orcamento, previa }: PropsRespostaCliente) {
    const [painel, setPainel] = useState<"aprovacao" | "alteracao" | null>(null);
    const fecharPainel = () => setPainel(null);

    if (estaFechado(orcamento.status)) {
        const { pagamento, conteudo, status } = orcamento;

        return (
            <>
                <OrcamentoAprovado
                    aprovacao={orcamento.aprovacao}
                    empresaNome={conteudo.empresa.nome}
                    pago={status === StatusOrcamento.PAGO}
                    comPagamento={pagamento !== null}
                    rolarAteAqui={painel === "aprovacao"}
                />
                {pagamento ? (
                    <PagamentoCliente
                        token={token}
                        pagamento={pagamento}
                        empresaNome={conteudo.empresa.nome}
                        previa={previa}
                    />
                ) : null}
            </>
        );
    }

    if (painel === "aprovacao") {
        return <PainelAprovacao token={token} conteudo={orcamento.conteudo} aoVoltar={fecharPainel} />;
    }

    if (painel === "alteracao") {
        return <PainelAlteracao token={token} aoConcluir={fecharPainel} />;
    }

    const pediuAlteracao = orcamento.status === StatusOrcamento.ALTERACAO_SOLICITADA;

    return (
        <>
            {pediuAlteracao ? (
                <Aviso variante="sucesso">
                    Seu pedido de alteração chegou para {orcamento.conteudo.empresa.nome}. Se preferir, você ainda pode
                    aprovar como está.
                </Aviso>
            ) : null}
            <div className={styles.barra}>
                <Botao className={styles.aprovar} disabled={previa} onClick={() => setPainel("aprovacao")}>
                    <Check size={22} strokeWidth={2.6} aria-hidden="true" />
                    Aprovar orçamento
                </Botao>
                <Botao
                    variante="secundario"
                    className={styles.alterar}
                    disabled={previa}
                    onClick={() => setPainel("alteracao")}
                >
                    {pediuAlteracao ? "Pedir outra alteração" : "Pedir alteração"}
                </Botao>
            </div>
        </>
    );
}
