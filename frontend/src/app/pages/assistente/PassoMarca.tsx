import {
    aplicarMascaraDocumento,
    COR_PADRAO_MARCA,
    type DadosEmpresa,
    type DadosMarcaEmpresa,
    esquemaMarcaEmpresa,
    NOMES_RAMO_ATIVIDADE,
    RamoAtividade,
    TAMANHO_MAXIMO_RAMO_OUTRO,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import CampoCor from "../../components/CampoCor";
import CampoLogo from "../../components/CampoLogo";
import CampoSelecao from "../../components/CampoSelecao";
import CampoTexto from "../../components/CampoTexto";
import { useRascunho } from "../../hooks/useRascunho";
import { useSalvarMarca } from "../../queries/empresa.queries";
import { extrairMensagemErro } from "../../utils/alerts";
import * as RascunhoUtil from "../../utils/rascunho";
import { extrairIniciais } from "../../utils/Utils";
import * as AssistenteUtils from "./AssistenteUtils";
import MolduraPasso from "./MolduraPasso";
import PreviaOrcamento from "./PreviaOrcamento";

const OPCOES_RAMO = Object.entries(NOMES_RAMO_ATIVIDADE).map(([valor, rotulo]) => ({ valor, rotulo }));

type PropsPassoMarca = {
    empresa: DadosEmpresa;
    usuarioId: string;
    aoAvancar: () => void;
    /** Só os dados da empresa: logo e cor ficam no editor do modelo. */
    emAjustes?: boolean;
};

export default function PassoMarca({ empresa, usuarioId, aoAvancar, emAjustes = false }: PropsPassoMarca) {
    const salvarMarca = useSalvarMarca();
    const [corSugerida, setCorSugerida] = useState<string | null>(null);

    const formulario = useForm<DadosMarcaEmpresa>({
        resolver: zodResolver(esquemaMarcaEmpresa),
        defaultValues: {
            ...AssistenteUtils.montarMarca(empresa),
            ...RascunhoUtil.ler<DadosMarcaEmpresa>(usuarioId, "marca"),
            ...(emAjustes && { cor_principal: empresa.cor_principal ?? COR_PADRAO_MARCA }),
        },
    });
    const limparRascunho = useRascunho(formulario, usuarioId, "marca");
    const [nome, ramo, corPrincipal] = useWatch({
        control: formulario.control,
        name: ["nome", "ramo", "cor_principal"],
    });
    const corPrevia = corPrincipal ?? COR_PADRAO_MARCA;

    const concluir = () => {
        limparRascunho();
        aoAvancar();
    };

    const enviar = formulario.handleSubmit((dados) => salvarMarca.mutate(dados, { onSuccess: concluir }));

    /** Uma cor escolhida à mão não é trocada pela do logo novo: a sugestão só entra na lista. */
    const aplicarSugestao = (cor: string | null) => {
        if (cor && (!corPrincipal || corPrincipal === corSugerida)) {
            formulario.setValue("cor_principal", cor, { shouldDirty: true, shouldValidate: true });
        }

        setCorSugerida(cor);
    };

    return (
        <MolduraPasso
            passo={1}
            emAjustes={emAjustes}
            titulo="Seu orçamento com a sua cara"
            textoApoio="Isso aparece no PDF e no link que o seu cliente recebe."
            mensagemErro={salvarMarca.isError ? extrairMensagemErro(salvarMarca.error) : undefined}
            carregando={salvarMarca.isPending}
            aoEnviar={enviar}
            aoPular={aoAvancar}
        >
            <CampoTexto
                controle={formulario.control}
                nome="nome"
                rotulo="Nome da empresa"
                textoApoio="Se você trabalha por conta própria, pode ser o seu nome."
                autoComplete="organization"
            />
            <CampoTexto
                controle={formulario.control}
                nome="documento"
                rotulo="CPF ou CNPJ (opcional)"
                formatar={aplicarMascaraDocumento}
                autoComplete="off"
            />
            <CampoSelecao controle={formulario.control} nome="ramo" rotulo="Ramo" opcoes={OPCOES_RAMO} />
            {ramo === RamoAtividade.OUTRO ? (
                <CampoTexto
                    controle={formulario.control}
                    nome="ramo_outro"
                    rotulo="Qual é o seu ramo?"
                    placeholder="Ex.: toldos e coberturas"
                    maxLength={TAMANHO_MAXIMO_RAMO_OUTRO}
                    autoComplete="off"
                />
            ) : null}

            {emAjustes ? null : (
                <>
                    <CampoLogo
                        logoUrl={empresa.logo_url}
                        iniciais={extrairIniciais(nome)}
                        cor={corPrevia}
                        aoMudar={aplicarSugestao}
                    />
                    <CampoCor controle={formulario.control} nome="cor_principal" corSugerida={corSugerida} />

                    <PreviaOrcamento nome={nome} cor={corPrevia} logoUrl={empresa.logo_url} />
                </>
            )}
        </MolduraPasso>
    );
}
