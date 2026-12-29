import Aviso from "../../../../components/Aviso";
import Botao from "../../../../components/Botao";
import Carregando from "../../../../components/Carregando";
import PixCopiaCola from "../../../../components/PixCopiaCola";
import { usePixFatura } from "../../../../queries/assinatura.queries";

/** Pix da fatura; a confirmação chega pelo tempo real, que atualiza a fatura. */
export default function PagamentoPix({ faturaId }: { faturaId: string }) {
    const { data: pix, isError, isFetching, refetch } = usePixFatura(faturaId);

    if (isError) {
        return (
            <>
                <Aviso variante="erro">O Pix não está disponível agora. Tente de novo ou pague com cartão.</Aviso>
                <Botao variante="secundario" carregando={isFetching} onClick={() => void refetch()}>
                    Tentar de novo
                </Botao>
            </>
        );
    }

    return pix ? (
        <PixCopiaCola codigo={pix.codigo} imagem={pix.imagem}>
            Esperando o pagamento. Esta tela avisa quando ele cair.
        </PixCopiaCola>
    ) : (
        <Carregando />
    );
}
