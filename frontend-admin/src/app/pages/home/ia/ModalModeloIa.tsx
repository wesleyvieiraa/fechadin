import { type DadosModeloIa, esquemaModeloIa, type ModeloIa } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import CampoDecimal from "../../../components/CampoDecimal";
import CampoSelecao from "../../../components/CampoSelecao";
import CampoTexto from "../../../components/CampoTexto";
import { useSalvarModeloIa } from "../../../queries/ia.queries";
import styles from "../../../styles/Ia.module.css";
import { alertaSucesso } from "../../../utils/alerts";
import ModalAcao from "../empresas/ModalAcao";
import * as IaUtils from "./IaUtils";

type PropsModalModeloIa = {
    /** Sem modelo, cadastra um novo. */
    modelo?: ModeloIa;
    aoFechar: () => void;
};

export default function ModalModeloIa({ modelo, aoFechar }: PropsModalModeloIa) {
    const salvarModelo = useSalvarModeloIa(modelo?.id);

    const formulario = useForm<DadosModeloIa>({
        resolver: zodResolver(esquemaModeloIa),
        defaultValues: IaUtils.valoresIniciaisModelo(modelo),
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarModelo.mutate(dados, {
            onSuccess: () => {
                aoFechar();
                alertaSucesso(modelo ? "Modelo salvo." : "Modelo cadastrado.");
            },
        });
    });

    return (
        <ModalAcao
            titulo={modelo ? `Editar ${modelo.modelo}` : "Novo modelo"}
            textoConfirmar={modelo ? "Salvar modelo" : "Cadastrar modelo"}
            carregando={salvarModelo.isPending}
            erro={salvarModelo.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <div className={styles.camposDuplos}>
                <CampoSelecao
                    controle={formulario.control}
                    nome="provedor"
                    rotulo="Provedor"
                    opcoes={IaUtils.OPCOES_PROVEDOR}
                />
                <CampoTexto
                    controle={formulario.control}
                    nome="modelo"
                    rotulo="Id do modelo"
                    placeholder="claude-haiku-5-5"
                    autoComplete="off"
                    maxLength={100}
                />
            </div>

            <fieldset className={styles.grupoPrecos}>
                <legend>Preços em US$ por 1 milhão de tokens</legend>
                <div className={styles.camposDuplos}>
                    <CampoDecimal
                        controle={formulario.control}
                        nome="precos.entrada"
                        rotulo="Entrada"
                        prefixo="US$"
                        casas={6}
                    />
                    <CampoDecimal
                        controle={formulario.control}
                        nome="precos.saida"
                        rotulo="Saída"
                        prefixo="US$"
                        casas={6}
                    />
                    <CampoDecimal
                        controle={formulario.control}
                        nome="precos.cache"
                        rotulo="Leitura do cache"
                        prefixo="US$"
                        casas={6}
                    />
                    <CampoDecimal
                        controle={formulario.control}
                        nome="precos.escrita_cache"
                        rotulo="Escrita no cache"
                        prefixo="US$"
                        casas={6}
                    />
                </div>
            </fieldset>

            <CampoDecimal
                controle={formulario.control}
                nome="precos.minuto"
                rotulo="Áudio, por minuto"
                prefixo="US$"
                casas={6}
                textoApoio="Só para modelos de transcrição. Nos outros, deixe zero."
            />

            <label className={styles.alternar}>
                <input type="checkbox" {...formulario.register("ativo")} />
                <span>
                    <b>Ativo</b>
                    <small>Inativo, o modelo é pulado na cadeia das tarefas.</small>
                </span>
            </label>

            {modelo ? (
                <Aviso>Os preços novos valem para os próximos usos. O custo já registrado não muda.</Aviso>
            ) : null}
        </ModalAcao>
    );
}
