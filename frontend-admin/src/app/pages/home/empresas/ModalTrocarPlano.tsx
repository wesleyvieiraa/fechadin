import {
    calcularPrecoCiclo,
    CicloAssinatura,
    type DadosEscolhaPlano,
    type EmpresaDetalhada,
    esquemaEscolhaPlano,
    formatarCentavos,
    NOMES_CICLO_ASSINATURA,
    type PlanoPublico,
    StatusAssinatura,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import CampoSelecao from "../../../components/CampoSelecao";
import { useTrocarPlano } from "../../../queries/empresa.queries";
import ModalAcao from "./ModalAcao";

const OPCOES_CICLO = Object.values(CicloAssinatura).map((ciclo) => ({
    valor: ciclo,
    rotulo: NOMES_CICLO_ASSINATURA[ciclo],
}));

type PropsModalTrocarPlano = {
    empresa: EmpresaDetalhada;
    planos: PlanoPublico[];
    aoFechar: () => void;
};

export default function ModalTrocarPlano({ empresa, planos, aoFechar }: PropsModalTrocarPlano) {
    const trocarPlano = useTrocarPlano(empresa.id);
    const { assinatura, valores } = empresa;
    const emTeste = assinatura.status === StatusAssinatura.EM_TESTE;

    const formulario = useForm<DadosEscolhaPlano>({
        resolver: zodResolver(esquemaEscolhaPlano),
        defaultValues: { plano_id: "", ciclo: assinatura.ciclo },
    });
    const [planoId, ciclo] = useWatch({ control: formulario.control, name: ["plano_id", "ciclo"] });
    const perdePreco = typeof valores?.preco_personalizado_centavos === "number" && planoId !== assinatura.plano.id;

    const enviar = formulario.handleSubmit((dados) => trocarPlano.mutate(dados, { onSuccess: aoFechar }));

    return (
        <ModalAcao
            titulo={`Trocar o plano de ${empresa.nome}`}
            textoConfirmar="Trocar plano"
            carregando={trocarPlano.isPending}
            erro={trocarPlano.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <p>
                {emTeste
                    ? "O cliente está no teste: o plano muda agora e o prazo do teste continua igual."
                    : "Vale a mesma regra da troca feita pelo cliente: plano mais caro começa quando a diferença for paga; mais barato, no fim do período já pago."}
            </p>
            <CampoSelecao
                controle={formulario.control}
                nome="plano_id"
                rotulo="Plano novo"
                opcoes={planos.map(({ id, nome, preco_centavos }) => ({
                    valor: id,
                    rotulo: `${nome} - ${formatarCentavos(calcularPrecoCiclo(preco_centavos, ciclo))}`,
                }))}
            />
            <CampoSelecao controle={formulario.control} nome="ciclo" rotulo="Cobrança" opcoes={OPCOES_CICLO} />
            {planoId && perdePreco ? (
                <Aviso variante="alerta">O cliente perde o preço personalizado ao mudar de plano.</Aviso>
            ) : null}
        </ModalAcao>
    );
}
