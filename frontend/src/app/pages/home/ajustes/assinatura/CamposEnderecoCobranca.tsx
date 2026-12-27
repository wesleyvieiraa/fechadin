import { aplicarMascaraCep, type DadosContratacao, UFS } from "@fechadin/shared";
import { useFormContext } from "react-hook-form";

import CampoSelecao from "../../../../components/CampoSelecao";
import CampoTexto from "../../../../components/CampoTexto";
import { useEnderecoPorCep } from "../../../../hooks/useEnderecoPorCep";
import styles from "../../../../styles/ModalAssinatura.module.css";

const OPCOES_UF = UFS.map((uf) => ({ valor: uf, rotulo: uf }));

/** Campos do endereço, a partir do CEP; usam o formulário de contratação do contexto. */
export default function CamposEnderecoCobranca() {
    const { control, getValues, setValue, setFocus } = useFormContext<DadosContratacao>();
    const { mudarCep, buscando, mensagemErro } = useEnderecoPorCep({
        lerCep: () => getValues("cep"),
        preencher: (campo, valor) => setValue(campo, valor, { shouldDirty: true, shouldValidate: true }),
        focar: (campo) => setFocus(campo),
    });

    return (
        <>
            <CampoTexto
                controle={control}
                nome="cep"
                rotulo="CEP"
                textoApoio={mensagemErro ?? "Com o CEP, a gente preenche o endereço para você."}
                formatar={aplicarMascaraCep}
                aoMudar={mudarCep}
                ocupado={buscando}
                inputMode="numeric"
                autoComplete="postal-code"
            />
            <CampoTexto controle={control} nome="logradouro" rotulo="Rua ou avenida" autoComplete="address-line1" />
            <div className={styles.linhaDupla}>
                <CampoTexto controle={control} nome="numero" rotulo="Número" textoApoio="Sem número? Escreva S/N." />
                <CampoTexto controle={control} nome="complemento" rotulo="Complemento (opcional)" />
            </div>
            <CampoTexto controle={control} nome="bairro" rotulo="Bairro" />
            <div className={styles.linhaCidade}>
                <CampoTexto controle={control} nome="cidade" rotulo="Cidade" autoComplete="address-level2" />
                <CampoSelecao
                    controle={control}
                    nome="uf"
                    rotulo="Estado"
                    textoVazio="UF"
                    opcoes={OPCOES_UF}
                    autoComplete="address-level1"
                />
            </div>
        </>
    );
}
