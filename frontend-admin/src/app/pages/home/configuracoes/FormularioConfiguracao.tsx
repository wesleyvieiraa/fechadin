import { type DadosConfiguracao, esquemaConfiguracao, PermissaoAdmin } from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import Botao from "../../../components/Botao";
import CampoDecimal from "../../../components/CampoDecimal";
import CampoNumero from "../../../components/CampoNumero";
import Cartao from "../../../components/Cartao";
import { usePode } from "../../../queries/autenticacao.queries";
import { useSalvarConfiguracao } from "../../../queries/configuracao.queries";
import styles from "../../../styles/FormularioPlano.module.css";
import { alertaSucesso } from "../../../utils/alerts";

export default function FormularioConfiguracao({ configuracao }: { configuracao: DadosConfiguracao }) {
    const pode = usePode();
    const salvarConfiguracao = useSalvarConfiguracao();

    const formulario = useForm<DadosConfiguracao>({
        resolver: zodResolver(esquemaConfiguracao),
        defaultValues: configuracao,
    });

    const enviar = formulario.handleSubmit((dados) => {
        salvarConfiguracao.mutate(dados, { onSuccess: () => alertaSucesso("Configurações salvas.") });
    });

    return (
        <Cartao titulo="Regras do sistema">
            <form className={styles.formulario} onSubmit={enviar} noValidate>
                <CampoNumero
                    controle={formulario.control}
                    nome="dias_teste"
                    rotulo="Dias de teste dos planos pagos"
                    textoApoio="Vale para novos cadastros. Para mudar o prazo de um cliente, use a tela Clientes."
                />
                <CampoNumero
                    controle={formulario.control}
                    nome="agrupamento_segundos"
                    rotulo="Espera por mais mensagens (segundos)"
                    textoApoio="Tempo sem mensagem nova no WhatsApp antes de montar o orçamento. Quem manda pronto não espera."
                />
                <CampoDecimal
                    controle={formulario.control}
                    nome="comissao_link_percentual"
                    rotulo="Comissão do pagamento pelo link (%)"
                    textoApoio="Sai do que o cliente recebe em cada etapa cobrada daqui para a frente. Use 0 para não cobrar."
                    casas={2}
                />

                {pode(PermissaoAdmin.CONFIGURACOES_EDITAR) ? (
                    <div className={styles.acoes}>
                        <Botao type="submit" carregando={salvarConfiguracao.isPending}>
                            Salvar
                        </Botao>
                    </div>
                ) : null}
            </form>
        </Cartao>
    );
}
