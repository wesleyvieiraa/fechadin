import {
    type DadosPrecoPersonalizado,
    type EmpresaDetalhada,
    esquemaPrecoPersonalizado,
    formatarCentavos,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import { useDefinirPreco } from "../../../queries/empresa.queries";
import ModalAcao from "./ModalAcao";

type PropsModalPreco = {
    empresa: EmpresaDetalhada;
    valores: NonNullable<EmpresaDetalhada["valores"]>;
    aoFechar: () => void;
};

export default function ModalPreco({ empresa, valores, aoFechar }: PropsModalPreco) {
    const definirPreco = useDefinirPreco(empresa.id);

    const formulario = useForm<DadosPrecoPersonalizado>({
        resolver: zodResolver(esquemaPrecoPersonalizado),
        defaultValues: { preco_centavos: valores.preco_personalizado_centavos },
    });

    const enviar = formulario.handleSubmit((dados) => definirPreco.mutate(dados, { onSuccess: aoFechar }));

    return (
        <ModalAcao
            titulo={`Preço de ${empresa.nome}`}
            textoConfirmar="Salvar preço"
            carregando={definirPreco.isPending}
            erro={definirPreco.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <p>
                Vale para as faturas em aberto e as próximas, só no plano {empresa.assinatura.plano.nome}. Se o cliente
                mudar de plano, volta ao preço normal.
            </p>
            <CampoNumero
                controle={formulario.control}
                nome="preco_centavos"
                rotulo="Preço por mês"
                formato="moeda"
                placeholder={formatarCentavos(valores.preco_plano_centavos)}
                textoApoio={`Vazio: preço do plano, ${formatarCentavos(valores.preco_plano_centavos)}. No anual, são cobrados 10 meses.`}
            />
        </ModalAcao>
    );
}
