import {
    aplicarMascaraCep,
    aplicarMascaraTelefone,
    type DadosContatoEmpresa,
    type DadosEmpresa,
    type EnderecoCep,
    esquemaContatoEmpresa,
    extrairDigitos,
    UFS,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoSelecao from "../../components/CampoSelecao";
import CampoTexto from "../../components/CampoTexto";
import { useBuscarCep } from "../../queries/endereco.queries";
import { useSalvarContato } from "../../queries/empresa.queries";
import { useRascunho } from "../../hooks/useRascunho";
import styles from "../../styles/Assistente.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import * as RascunhoUtil from "../../utils/rascunho";
import * as AssistenteUtils from "./AssistenteUtils";
import MolduraPasso from "./MolduraPasso";

const TAMANHO_CEP = 8;
const OPCOES_UF = UFS.map((uf) => ({ valor: uf, rotulo: uf }));

type PropsPassoContato = {
    empresa: DadosEmpresa;
    emailConta: string;
    usuarioId: string;
    aoAvancar: () => void;
    emAjustes?: boolean;
};

export default function PassoContato({ empresa, emailConta, usuarioId, aoAvancar, emAjustes }: PropsPassoContato) {
    const salvarContato = useSalvarContato();
    const buscarCep = useBuscarCep();

    const formulario = useForm<DadosContatoEmpresa>({
        resolver: zodResolver(esquemaContatoEmpresa),
        defaultValues: {
            ...AssistenteUtils.montarContato(empresa, emailConta),
            ...RascunhoUtil.ler<DadosContatoEmpresa>(usuarioId, "contato"),
        },
    });

    const limparRascunho = useRascunho(formulario, usuarioId, "contato");

    const concluir = () => {
        limparRascunho();
        aoAvancar();
    };

    const enviar = formulario.handleSubmit((dados) => salvarContato.mutate(dados, { onSuccess: concluir }));

    /** Rua e bairro vazios (CEP único da cidade) não apagam o que já foi digitado. */
    const preencherEndereco = (cep: string, endereco: EnderecoCep) => {
        if (formulario.getValues("cep") !== cep) {
            return;
        }

        for (const campo of ["logradouro", "bairro", "cidade", "uf"] as const) {
            if (endereco[campo]) {
                formulario.setValue(campo, endereco[campo], { shouldDirty: true, shouldValidate: true });
            }
        }

        formulario.setFocus(endereco.logradouro ? "numero" : "logradouro");
    };

    const mudarCep = (cep: string) => {
        const digitos = extrairDigitos(cep);

        buscarCep.reset();

        if (digitos.length === TAMANHO_CEP) {
            buscarCep.mutate(digitos, { onSuccess: (endereco) => preencherEndereco(cep, endereco) });
        }
    };

    return (
        <MolduraPasso
            passo={2}
            emAjustes={emAjustes}
            titulo="Como o cliente fala com você"
            textoApoio="Esses dados vão no orçamento. Nos opcionais, preencha só o que quiser mostrar."
            urlVoltar="/assistente/marca"
            mensagemErro={salvarContato.isError ? extrairMensagemErro(salvarContato.error) : undefined}
            carregando={salvarContato.isPending}
            aoEnviar={enviar}
            aoPular={aoAvancar}
        >
            <CampoTexto
                controle={formulario.control}
                nome="telefone"
                rotulo="Telefone ou WhatsApp"
                tipo="tel"
                formatar={aplicarMascaraTelefone}
                autoComplete="tel-national"
            />
            <CampoTexto
                controle={formulario.control}
                nome="email"
                rotulo="E-mail (opcional)"
                tipo="email"
                autoComplete="email"
            />

            <CampoTexto
                controle={formulario.control}
                nome="cep"
                rotulo="CEP (opcional)"
                textoApoio={
                    buscarCep.isError
                        ? extrairMensagemErro(buscarCep.error)
                        : "Com o CEP, a gente preenche o endereço para você."
                }
                formatar={aplicarMascaraCep}
                aoMudar={mudarCep}
                ocupado={buscarCep.isPending}
                inputMode="numeric"
                autoComplete="postal-code"
            />
            <CampoTexto
                controle={formulario.control}
                nome="logradouro"
                rotulo="Rua ou avenida (opcional)"
                autoComplete="address-line1"
            />
            <div className={styles.linhaDupla}>
                <CampoTexto controle={formulario.control} nome="numero" rotulo="Número (opcional)" />
                <CampoTexto controle={formulario.control} nome="complemento" rotulo="Complemento (opcional)" />
            </div>
            <CampoTexto controle={formulario.control} nome="bairro" rotulo="Bairro (opcional)" />
            <div className={styles.linhaCidade}>
                <CampoTexto controle={formulario.control} nome="cidade" rotulo="Cidade" autoComplete="address-level2" />
                <CampoSelecao
                    controle={formulario.control}
                    nome="uf"
                    rotulo="Estado"
                    textoVazio="UF"
                    opcoes={OPCOES_UF}
                    autoComplete="address-level1"
                />
            </div>
        </MolduraPasso>
    );
}
