import {
    type DadosFuncionalidadesEmpresa,
    type EmpresaDetalhada,
    esquemaFuncionalidadesEmpresa,
    NOMES_FUNCIONALIDADE,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useController, useForm } from "react-hook-form";

import SelecaoSobreposicao from "../../../components/SelecaoSobreposicao";
import { useDefinirFuncionalidades } from "../../../queries/empresa.queries";
import styles from "../../../styles/DetalhesEmpresa.module.css";
import CampoLimite from "./CampoLimite";
import * as EmpresasUtils from "./EmpresasUtils";
import ModalAcao from "./ModalAcao";

type PropsModalFuncionalidades = {
    empresa: EmpresaDetalhada;
    aoFechar: () => void;
};

export default function ModalFuncionalidades({ empresa, aoFechar }: PropsModalFuncionalidades) {
    const definirFuncionalidades = useDefinirFuncionalidades(empresa.id);
    const { assinatura, condicoes_plano, sobreposicoes } = empresa;

    const formulario = useForm<DadosFuncionalidadesEmpresa>({
        resolver: zodResolver(esquemaFuncionalidadesEmpresa),
        defaultValues: sobreposicoes,
    });
    const { field: campo } = useController({ control: formulario.control, name: "funcionalidades" });

    const enviar = formulario.handleSubmit((dados) => {
        definirFuncionalidades.mutate(dados, { onSuccess: aoFechar });
    });

    return (
        <ModalAcao
            titulo={`Funcionalidades de ${empresa.nome}`}
            textoConfirmar="Salvar"
            carregando={definirFuncionalidades.isPending}
            erro={definirFuncionalidades.error}
            aoEnviar={() => void enviar()}
            aoFechar={aoFechar}
        >
            <p>O que você mudar aqui vale só para este cliente, mesmo que ele troque de plano.</p>

            {EmpresasUtils.CHAVES_LIMITE.map((chave) => (
                <CampoLimite
                    key={chave}
                    controle={formulario.control}
                    chave={chave}
                    nomePlano={assinatura.plano.nome}
                    limitePlano={condicoes_plano[chave]}
                />
            ))}

            <div className={styles.opcoes}>
                {EmpresasUtils.CHAVES_FUNCIONALIDADE.map((chave) => (
                    <SelecaoSobreposicao
                        key={chave}
                        rotulo={NOMES_FUNCIONALIDADE[chave]}
                        origem={assinatura.plano.nome}
                        padrao={condicoes_plano.funcionalidades.includes(chave)}
                        valor={campo.value[chave]}
                        textoNegar="Bloquear"
                        aoMudar={(valor) => campo.onChange({ ...campo.value, [chave]: valor })}
                    />
                ))}
            </div>
        </ModalAcao>
    );
}
