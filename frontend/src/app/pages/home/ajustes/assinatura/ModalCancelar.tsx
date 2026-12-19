import { type Assinatura, formatarDia, StatusAssinatura } from "@fechadin/shared";

import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Modal from "../../../../components/Modal";
import { useCancelarAssinatura } from "../../../../queries/assinatura.queries";
import styles from "../../../../styles/ModalAssinatura.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";

const descreverEfeito = ({ plano, status, acesso_ate }: Assinatura, agora: Date): string => {
    if (!acesso_ate) {
        return "A fatura em aberto é cancelada, e você continua no plano Grátis.";
    }

    if (new Date(acesso_ate) <= agora) {
        return "Você passa para o plano Grátis agora, e a fatura em aberto é cancelada.";
    }

    const dia = formatarDia(acesso_ate);

    return status === StatusAssinatura.EM_TESTE
        ? `Seu teste do ${plano.nome} continua até ${dia}, e nada é cobrado.`
        : `Você usa o ${plano.nome} até ${dia}, que já está pago. Depois, passa para o plano Grátis.`;
};

type PropsModalCancelar = { assinatura: Assinatura; agora: Date; aoFechar: () => void };

export default function ModalCancelar({ assinatura, agora, aoFechar }: PropsModalCancelar) {
    const cancelar = useCancelarAssinatura();
    const { renova } = assinatura;

    const fechar = () => {
        if (!cancelar.isPending) {
            aoFechar();
        }
    };

    return (
        <Modal
            titulo={renova ? "Cancelar a assinatura?" : "Ir para o plano Grátis?"}
            aoFechar={fechar}
            rodape={
                <>
                    <Botao variante="secundario" data-foco-inicial disabled={cancelar.isPending} onClick={fechar}>
                        {renova ? "Manter assinatura" : "Voltar"}
                    </Botao>
                    <Botao
                        variante={renova ? "perigo" : "principal"}
                        carregando={cancelar.isPending}
                        onClick={() => cancelar.mutate(undefined, { onSuccess: aoFechar })}
                    >
                        {renova ? "Cancelar assinatura" : "Ir para o Grátis"}
                    </Botao>
                </>
            }
        >
            <div className={styles.corpo}>
                <p>{descreverEfeito(assinatura, agora)}</p>
                <p>Seus orçamentos e clientes continuam aqui.</p>
                {cancelar.isError ? <Aviso variante="erro">{extrairMensagemErro(cancelar.error)}</Aviso> : null}
            </div>
        </Modal>
    );
}
