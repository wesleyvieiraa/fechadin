import {
    aplicarMascaraCep,
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type DadosAtivarRecebimento,
    type DadosEmpresa,
    esquemaAtivarRecebimento,
    UFS,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, Link2, ShieldCheck } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import Aviso from "../../../../components/Aviso";
import BarraAcoes from "../../../../components/BarraAcoes";
import Botao from "../../../../components/Botao";
import CampoNumero from "../../../../components/CampoNumero";
import CampoSelecao from "../../../../components/CampoSelecao";
import CampoTexto from "../../../../components/CampoTexto";
import Folha from "../../../../components/Folha";
import { useEnderecoPorCep } from "../../../../hooks/useEnderecoPorCep";
import { useAtivarRecebimento } from "../../../../queries/recebimento.queries";
import styles from "../../../../styles/RecebimentosAjustes.module.css";
import { extrairMensagemErro } from "../../../../utils/alerts";
import * as RecebimentosUtils from "./RecebimentosUtils";

const OPCOES_UF = UFS.map((uf) => ({ valor: uf, rotulo: uf }));

const VANTAGENS = [
    { Icone: Link2, texto: "O cliente aprova e já paga, no mesmo link, com Pix, boleto ou cartão." },
    {
        Icone: Banknote,
        texto: "O dinheiro cai na sua conta de recebimento, e você transfere para o seu banco quando quiser.",
    },
    { Icone: ShieldCheck, texto: "A conta fica no seu nome, no Asaas, uma instituição de pagamento." },
];

type PropsFormularioAtivacao = { empresa: DadosEmpresa; emailConta: string };

/** Abre a conta de recebimento; os dados digitados não ficam guardados no navegador. */
export default function FormularioAtivacao({ empresa, emailConta }: PropsFormularioAtivacao) {
    const ativar = useAtivarRecebimento();
    const formulario = useForm<DadosAtivarRecebimento>({
        resolver: zodResolver(esquemaAtivarRecebimento),
        defaultValues: RecebimentosUtils.montarTitular(empresa, emailConta),
    });
    const { control, getValues, setValue, setFocus, register, formState } = formulario;
    const documento = useWatch({ control, name: "documento" });
    const empresarial = RecebimentosUtils.ehCnpj(documento ?? "");
    const { mudarCep, buscando, mensagemErro } = useEnderecoPorCep({
        lerCep: () => getValues("cep"),
        preencher: (campo, valor) => setValue(campo, valor, { shouldDirty: true, shouldValidate: true }),
        focar: (campo) => setFocus(campo),
    });

    return (
        <form
            className={styles.formulario}
            onSubmit={(evento) => void formulario.handleSubmit((dados) => ativar.mutate(dados))(evento)}
            noValidate
        >
            <ul className={`${styles.vantagens} ds-entrada`}>
                {VANTAGENS.map(({ Icone, texto }) => (
                    <li key={texto}>
                        <Icone size={22} aria-hidden="true" />
                        <span>{texto}</span>
                    </li>
                ))}
            </ul>

            <Folha titulo="Titular da conta" ordem={1}>
                <div className={styles.linhaDupla}>
                    <CampoTexto
                        controle={control}
                        nome="documento"
                        rotulo="CPF ou CNPJ"
                        formatar={aplicarMascaraDocumento}
                        autoComplete="off"
                    />
                    <CampoTexto
                        controle={control}
                        nome="nome"
                        rotulo={empresarial ? "Razão social" : "Nome completo"}
                        textoApoio="Igual ao da Receita Federal."
                        autoComplete="off"
                        maxLength={120}
                    />
                    {empresarial ? (
                        <CampoSelecao
                            controle={control}
                            nome="tipo_empresa"
                            rotulo="Tipo da empresa"
                            opcoes={RecebimentosUtils.OPCOES_TIPO_EMPRESA}
                        />
                    ) : (
                        <CampoTexto
                            controle={control}
                            nome="data_nascimento"
                            rotulo="Data de nascimento"
                            tipo="date"
                            autoComplete="bday"
                        />
                    )}
                    <CampoNumero
                        controle={control}
                        nome="renda_mensal_centavos"
                        rotulo={empresarial ? "Faturamento por mês" : "Renda por mês"}
                        textoApoio="Um valor aproximado basta."
                        formato="moeda"
                        placeholder="R$ 0,00"
                    />
                    <CampoTexto controle={control} nome="email" rotulo="E-mail" tipo="email" autoComplete="email" />
                    <CampoTexto
                        controle={control}
                        nome="celular"
                        rotulo="Celular"
                        tipo="tel"
                        formatar={aplicarMascaraTelefone}
                        autoComplete="tel-national"
                    />
                </div>
            </Folha>

            <Folha titulo="Endereço" ordem={2}>
                <div className={styles.linhaDupla}>
                    <CampoTexto
                        controle={control}
                        nome="cep"
                        rotulo="CEP"
                        textoApoio={mensagemErro ?? "Com o CEP, a gente preenche o resto."}
                        formatar={aplicarMascaraCep}
                        aoMudar={mudarCep}
                        ocupado={buscando}
                        inputMode="numeric"
                        autoComplete="postal-code"
                    />
                    <CampoTexto
                        controle={control}
                        nome="logradouro"
                        rotulo="Rua ou avenida"
                        autoComplete="address-line1"
                    />
                    <CampoTexto
                        controle={control}
                        nome="numero"
                        rotulo="Número"
                        textoApoio="Sem número? Escreva S/N."
                    />
                    <CampoTexto controle={control} nome="complemento" rotulo="Complemento (opcional)" />
                    <CampoTexto controle={control} nome="bairro" rotulo="Bairro" />
                    <div className={styles.linhaCidade}>
                        <CampoTexto controle={control} nome="cidade" rotulo="Cidade" autoComplete="address-level2" />
                        <CampoSelecao controle={control} nome="uf" rotulo="Estado" textoVazio="UF" opcoes={OPCOES_UF} />
                    </div>
                </div>
            </Folha>

            <div>
                <label className={styles.aceite}>
                    <input type="checkbox" {...register("aceite")} />
                    <span>
                        Autorizo o FechaDin a abrir uma conta no Asaas em nome deste titular e a enviar esses dados para
                        isso.
                    </span>
                </label>
                {formState.errors.aceite ? (
                    <span className={styles.erro} role="alert">
                        {formState.errors.aceite.message}
                    </span>
                ) : null}
            </div>

            <BarraAcoes>
                {ativar.isError ? <Aviso variante="erro">{extrairMensagemErro(ativar.error)}</Aviso> : null}
                <Botao type="submit" carregando={ativar.isPending}>
                    Abrir minha conta
                </Botao>
            </BarraAcoes>
        </form>
    );
}
