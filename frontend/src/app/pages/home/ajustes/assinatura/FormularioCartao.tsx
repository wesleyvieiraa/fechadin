import {
    aplicarMascaraCartao,
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    aplicarMascaraValidadeCartao,
    type DadosCartao,
    esquemaCartao,
    extrairDigitos,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useForm } from "react-hook-form";

import CampoTexto from "../../../../components/CampoTexto";
import styles from "../../../../styles/ModalPagar.module.css";

const TAMANHO_MAXIMO_CODIGO = 4;

type PropsFormularioCartao = {
    /** Liga o botão do rodapé do modal ao formulário. */
    id: string;
    valoresIniciais: DadosCartao;
    aoEnviar: (cartao: DadosCartao) => void;
};

/** Os dados do cartão vivem só neste formulário: não vão para rascunho nem para o navegador. */
export default function FormularioCartao({ id, valoresIniciais, aoEnviar }: PropsFormularioCartao) {
    const { control, handleSubmit } = useForm<DadosCartao>({
        resolver: zodResolver(esquemaCartao),
        defaultValues: valoresIniciais,
    });

    return (
        <form
            id={id}
            className={styles.formulario}
            onSubmit={(evento) => void handleSubmit(aoEnviar)(evento)}
            noValidate
        >
            <CampoTexto
                controle={control}
                nome="numero"
                rotulo="Número do cartão"
                formatar={aplicarMascaraCartao}
                inputMode="numeric"
                autoComplete="cc-number"
            />
            <CampoTexto controle={control} nome="nome" rotulo="Nome impresso no cartão" autoComplete="cc-name" />
            <div className={styles.linhaDupla}>
                <CampoTexto
                    controle={control}
                    nome="validade"
                    rotulo="Validade"
                    placeholder="MM/AA"
                    formatar={aplicarMascaraValidadeCartao}
                    inputMode="numeric"
                    autoComplete="cc-exp"
                />
                <CampoTexto
                    controle={control}
                    nome="codigo_seguranca"
                    rotulo="Código (CVV)"
                    formatar={(texto) => extrairDigitos(texto).slice(0, TAMANHO_MAXIMO_CODIGO)}
                    inputMode="numeric"
                    autoComplete="cc-csc"
                />
            </div>

            <h3 className={styles.subtitulo}>Dono do cartão</h3>
            <div className={styles.linhaDupla}>
                <CampoTexto
                    controle={control}
                    nome="documento"
                    rotulo="CPF ou CNPJ"
                    formatar={aplicarMascaraDocumento}
                    inputMode="numeric"
                    autoComplete="off"
                />
                <CampoTexto
                    controle={control}
                    nome="telefone"
                    rotulo="Telefone"
                    tipo="tel"
                    formatar={aplicarMascaraTelefone}
                    autoComplete="tel-national"
                />
                <CampoTexto
                    controle={control}
                    nome="cep"
                    rotulo="CEP"
                    formatar={aplicarMascaraCep}
                    inputMode="numeric"
                    autoComplete="postal-code"
                />
                <CampoTexto controle={control} nome="numero_endereco" rotulo="Número do endereço" autoComplete="off" />
            </div>

            <p className={styles.nota}>
                <Lock size={16} aria-hidden="true" />
                Usado só para a cobrança, feita pelo Asaas. O FechaDin não guarda o número nem o código do cartão.
            </p>
        </form>
    );
}
