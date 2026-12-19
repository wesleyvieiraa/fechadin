import {
    type DadosCortesia,
    type EmpresaDetalhada,
    esquemaCortesia,
    extrairDiaBrasilia,
    type PlanoPublico,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import { useConcederCortesia } from "../../../queries/empresa.queries";
import ModalAcao from "./ModalAcao";

type PropsModalCortesia = {
    empresa: EmpresaDetalhada;
    planos: PlanoPublico[];
    aoFechar: () => void;
};

export default function ModalCortesia({ empresa, planos, aoFechar }: PropsModalCortesia) {
    const concederCortesia = useConcederCortesia(empresa.id);
    const { plano, cortesia, acesso_ate } = empresa.assinatura;

    const formulario = useForm<DadosCortesia>({
        resolver: zodResolver(esquemaCortesia),
        defaultValues: {
            plano_id: planos.some(({ id }) => id === plano.id) ? plano.id : "",
            ultimo_dia: cortesia && acesso_ate ? extrairDiaBrasilia(new Date(acesso_ate)) : "",
        },
    });

    const enviar = formulario.handleSubmit((dados) => concederCortesia.mutate(dados, { onSuccess: aoFechar }));

    return (
        <ModalAcao
            titulo={cortesia ? "Alterar cortesia" : `Dar cortesia para ${empresa.nome}`}
            textoConfirmar={cortesia ? "Salvar cortesia" : "Dar cortesia"}
            carregando={concederCortesia.isPending}
            erro={concederCortesia.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            {empresa.assinatura.renova ? (
                <Aviso variante="alerta">
                    A cobrança deste cliente é encerrada e as faturas em aberto são canceladas. O que já foi pago não é
                    devolvido.
                </Aviso>
            ) : null}
            <CampoSelecao
                controle={formulario.control}
                nome="plano_id"
                rotulo="Plano"
                opcoes={planos.map(({ id, nome }) => ({ valor: id, rotulo: nome }))}
            />
            <CampoTexto
                controle={formulario.control}
                nome="ultimo_dia"
                rotulo="Último dia (opcional)"
                tipo="date"
                min={extrairDiaBrasilia(new Date())}
                textoApoio="Vazio: vale até você encerrar. No fim, o cliente vai para o plano Grátis."
            />
        </ModalAcao>
    );
}
