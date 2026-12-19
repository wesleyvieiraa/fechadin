import {
    type ConteudoPublico,
    type DadosAprovacaoOrcamento,
    esquemaAprovacaoOrcamento,
    formatarCentavos,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoTexto from "../../components/CampoTexto";
import { useAprovar } from "../../queries/orcamento-publico.queries";
import { extrairMensagemErro } from "../../utils/alerts";
import PainelResposta from "./PainelResposta";

type PropsPainelAprovacao = { token: string; conteudo: ConteudoPublico; aoVoltar: () => void };

export default function PainelAprovacao({ token, conteudo, aoVoltar }: PropsPainelAprovacao) {
    const aprovar = useAprovar(token);
    const { control, handleSubmit } = useForm<DadosAprovacaoOrcamento>({
        resolver: zodResolver(esquemaAprovacaoOrcamento),
        defaultValues: { nome: "" },
    });

    return (
        <PainelResposta
            titulo="Quem está aprovando?"
            textoEnviar="Confirmar aprovação"
            enviando={aprovar.isPending}
            mensagemErro={aprovar.isError ? extrairMensagemErro(aprovar.error) : null}
            aoEnviar={handleSubmit((dados) => aprovar.mutate(dados))}
            aoVoltar={aoVoltar}
        >
            <p>
                Você aprova o total de <strong>{formatarCentavos(conteudo.total_centavos)}</strong>. Como prova do
                aceite, registramos seu nome, a data, o IP e o navegador.
            </p>
            <CampoTexto controle={control} nome="nome" rotulo="Seu nome completo" autoComplete="name" maxLength={120} />
        </PainelResposta>
    );
}
