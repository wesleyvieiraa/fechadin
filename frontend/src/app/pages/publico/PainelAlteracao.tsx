import { type DadosPedidoAlteracao, esquemaPedidoAlteracao } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoTextoLongo from "../../components/CampoTextoLongo";
import { usePedirAlteracao } from "../../queries/orcamento-publico.queries";
import { extrairMensagemErro } from "../../utils/alerts";
import PainelResposta from "./PainelResposta";

type PropsPainelAlteracao = {
    token: string;
    /** Fecha o painel, com o pedido enviado ou não. */
    aoConcluir: () => void;
};

export default function PainelAlteracao({ token, aoConcluir }: PropsPainelAlteracao) {
    const pedirAlteracao = usePedirAlteracao(token);
    const { control, handleSubmit } = useForm<DadosPedidoAlteracao>({
        resolver: zodResolver(esquemaPedidoAlteracao),
        defaultValues: { mensagem: "" },
    });

    return (
        <PainelResposta
            titulo="Pedir alteração"
            textoEnviar="Enviar pedido"
            enviando={pedirAlteracao.isPending}
            mensagemErro={pedirAlteracao.isError ? extrairMensagemErro(pedirAlteracao.error) : null}
            aoEnviar={handleSubmit((dados) => pedirAlteracao.mutate(dados, { onSuccess: aoConcluir }))}
            aoVoltar={aoConcluir}
        >
            <CampoTextoLongo
                controle={control}
                nome="mensagem"
                rotulo="O que você quer mudar?"
                placeholder="Ex.: trocar o MDF branco por amadeirado"
                maxLength={1000}
            />
        </PainelResposta>
    );
}
