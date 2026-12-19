import { type DadosCotaExtra, type EmpresaDetalhada, esquemaCotaExtra } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoNumero from "../../../components/CampoNumero";
import { useAdicionarCota } from "../../../queries/empresa.queries";
import ModalAcao from "./ModalAcao";

type PropsModalCota = {
    empresa: EmpresaDetalhada;
    aoFechar: () => void;
};

export default function ModalCota({ empresa, aoFechar }: PropsModalCota) {
    const adicionarCota = useAdicionarCota(empresa.id);
    const formulario = useForm<DadosCotaExtra>({ resolver: zodResolver(esquemaCotaExtra) });

    const enviar = formulario.handleSubmit((dados) => adicionarCota.mutate(dados, { onSuccess: aoFechar }));

    return (
        <ModalAcao
            titulo="Dar orçamentos extras"
            textoConfirmar="Dar orçamentos"
            carregando={adicionarCota.isPending}
            erro={adicionarCota.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <p>
                São usados quando a cota do mês acaba, e o que sobrar fica para depois. Hoje o cliente tem{" "}
                <b>{empresa.assinatura.cota_extra}</b>.
            </p>
            <CampoNumero controle={formulario.control} nome="quantidade" rotulo="Quantos orçamentos a mais" />
        </ModalAcao>
    );
}
