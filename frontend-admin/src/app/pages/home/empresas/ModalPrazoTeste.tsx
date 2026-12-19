import { type DadosPrazoTeste, type Empresa, esquemaPrazoTeste, extrairDiaBrasilia } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoTexto from "../../../components/CampoTexto";
import { useAlterarPrazoTeste } from "../../../queries/empresa.queries";
import ModalAcao from "./ModalAcao";

type PropsModalPrazoTeste = {
    empresa: Empresa;
    aoFechar: () => void;
};

export default function ModalPrazoTeste({ empresa, aoFechar }: PropsModalPrazoTeste) {
    const alterarPrazo = useAlterarPrazoTeste(empresa.id);

    const formulario = useForm<DadosPrazoTeste>({
        resolver: zodResolver(esquemaPrazoTeste),
        defaultValues: {
            ultimo_dia: empresa.teste_termina_em ? extrairDiaBrasilia(new Date(empresa.teste_termina_em)) : "",
        },
    });

    const enviar = formulario.handleSubmit((dados) => alterarPrazo.mutate(dados, { onSuccess: aoFechar }));

    return (
        <ModalAcao
            titulo={`Teste de ${empresa.nome}`}
            textoConfirmar="Salvar prazo"
            carregando={alterarPrazo.isPending}
            erro={alterarPrazo.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <CampoTexto
                controle={formulario.control}
                nome="ultimo_dia"
                rotulo="Último dia do teste"
                tipo="date"
                min={extrairDiaBrasilia(new Date())}
            />
        </ModalAcao>
    );
}
