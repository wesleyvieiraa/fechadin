import type { CicloAssinatura, PlanoPublico } from "@fechadin/shared";
import type { ReactNode } from "react";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Modal from "../../../../components/Modal";
import { useTrocarPlano } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ModalAssinatura.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";

export type PropsTroca = { plano: PlanoPublico; ciclo: CicloAssinatura; aoFechar: () => void };

type PropsConfirmacaoTroca = PropsTroca & {
    titulo: string;
    acao: string;
    /** Libera o botão de confirmar. */
    pronto: boolean;
    children: ReactNode;
};

export default function ConfirmacaoTroca(props: PropsConfirmacaoTroca) {
    const { plano, ciclo, titulo, acao, pronto, aoFechar, children } = props;
    const trocar = useTrocarPlano();

    const concluir = () => {
        aoFechar();
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const fechar = () => {
        if (!trocar.isPending) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo={titulo}
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" data-foco-inicial disabled={trocar.isPending} onClick={fechar}>
                        Voltar
                    </Botao>
                    <Botao
                        disabled={!pronto}
                        carregando={trocar.isPending}
                        onClick={() => trocar.mutate({ plano_id: plano.id, ciclo }, { onSuccess: concluir })}
                    >
                        {acao}
                    </Botao>
                </>
            }
        >
            <div className={styles.corpo}>
                {children}
                {trocar.isError ? <Aviso variante="erro">{extrairMensagemErro(trocar.error)}</Aviso> : null}
            </div>
        </Modal>
    );
}
