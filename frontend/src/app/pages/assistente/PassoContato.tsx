import {
    aplicarMascaraCep,
    aplicarMascaraTelefone,
    type DadosContatoEmpresa,
    type DadosEmpresa,
    esquemaContatoEmpresa,
    UFS,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import CampoSelecao from "../../components/CampoSelecao";
import CampoTexto from "../../components/CampoTexto";
import { useSalvarContato } from "../../queries/empresa.queries";
import { useEnderecoPorCep } from "../../hooks/useEnderecoPorCep";
import { useRascunho } from "../../hooks/useRascunho";
import styles from "../../styles/Assistente.module.css";
import { extrairMensagemErro } from "../../utils/alerts";
import * as RascunhoUtil from "../../utils/rascunho";
import * as AssistenteUtils from "./AssistenteUtils";
import MolduraPasso from "./MolduraPasso";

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

    const formulario = useForm<DadosContatoEmpresa>({
        resolver: zodResolver(esquemaContatoEmpresa),
        defaultValues: {
            ...AssistenteUtils.montarContato(empresa, emailConta),
            ...RascunhoUtil.ler<DadosContatoEmpresa>(usuarioId, "contato"),
        },
    });

    const { mudarCep, buscando, mensagemErro } = useEnderecoPorCep({
        lerCep: () => formulario.getValues("cep"),
        preencher: (campo, valor) => formulario.setValue(campo, valor, { shouldDirty: true, shouldValidate: true }),
        focar: (campo) => formulario.setFocus(campo),
    });

    const limparRascunho = useRascunho(formulario, usuarioId, "contato");

    const concluir = () => {
        limparRascunho();
        aoAvancar();
    };

    const enviar = formulario.handleSubmit((dados) => salvarContato.mutate(dados, { onSuccess: concluir }));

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
                textoApoio={mensagemErro ?? "Com o CEP, a gente preenche o endereço para você."}
                formatar={aplicarMascaraCep}
                aoMudar={mudarCep}
                ocupado={buscando}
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
