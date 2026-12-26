import {
    COR_PADRAO_MARCA,
    CORES_SECUNDARIAS,
    type DadosEmpresa,
    type DadosTemplate,
    esquemaTemplate,
    type TemplateEmpresa,
} from "@fechadin/shared";
import { FAMILIAS_FONTE } from "@fechadin/templates-orcamento";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import CampoCor from "../../../components/CampoCor";
import CampoLogo from "../../../components/CampoLogo";
import Folha from "../../../components/Folha";
import { useSalvarTemplate } from "../../../queries/template.queries";
import styles from "../../../styles/EditorModelo.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import { extrairIniciais } from "../../../utils/Utils";
import * as AjustesUtils from "./AjustesUtils";
import CamposVisiveis from "./CamposVisiveis";
import MiniaturaFormato from "./MiniaturaFormato";
import MiniaturaLayout from "./MiniaturaLayout";
import OpcoesModelo from "./OpcoesModelo";
import PreviaModelo from "./PreviaModelo";

const DURACAO_CONFIRMACAO_MS = 6000;

type PropsEditorModelo = {
    empresa: DadosEmpresa;
    template: TemplateEmpresa;
};

/** Escolhas visuais do orçamento com a prévia ao lado; o logo é salvo na hora, o resto no botão. */
export default function EditorModelo({ empresa, template }: PropsEditorModelo) {
    const { personalizavel, com_marca_dagua, logo_url } = template;
    const salvarTemplate = useSalvarTemplate(personalizavel);
    const [corSugerida, setCorSugerida] = useState<string | null>(null);

    const formulario = useForm<DadosTemplate>({
        resolver: zodResolver(esquemaTemplate),
        defaultValues: AjustesUtils.montarValores(template),
    });
    const { control, formState } = formulario;
    const escolhas = useWatch({ control }) as DadosTemplate;
    const exemplo = useMemo(
        () => AjustesUtils.montarExemplo(empresa, new Date(), escolhas.layout),
        [empresa, escolhas.layout],
    );

    const enviar = formulario.handleSubmit((dados) =>
        salvarTemplate.mutate(dados, { onSuccess: (salvo) => formulario.reset(AjustesUtils.montarValores(salvo)) }),
    );

    const desfazer = () => {
        formulario.reset();
        salvarTemplate.reset();
    };

    const { isSuccess: salvou, reset: limparSalvamento } = salvarTemplate;

    useEffect(() => {
        if (!salvou) {
            return;
        }

        const temporizador = setTimeout(limparSalvamento, DURACAO_CONFIRMACAO_MS);

        return () => clearTimeout(temporizador);
    }, [salvou, limparSalvamento]);

    /** Uma cor escolhida à mão não é trocada pela do logo novo: a sugestão só entra na lista. */
    const aplicarSugestao = (cor: string | null) => {
        if (cor && [COR_PADRAO_MARCA, corSugerida].includes(escolhas.cor_principal)) {
            formulario.setValue("cor_principal", cor, { shouldDirty: true });
        }

        setCorSugerida(cor);
    };

    return (
        <form className={styles.editor} onSubmit={enviar} noValidate>
            <div className={styles.colunas}>
                <Folha titulo="Sua marca no orçamento" ordem={1}>
                    <CampoLogo
                        logoUrl={logo_url}
                        iniciais={extrairIniciais(empresa.nome)}
                        cor={escolhas.cor_principal}
                        aoMudar={aplicarSugestao}
                    />
                    <CampoCor controle={control} nome="cor_principal" corSugerida={corSugerida} />

                    <OpcoesModelo
                        controle={control}
                        nome="formato_envio"
                        rotulo="PDF que vai no WhatsApp"
                        opcoes={AjustesUtils.FORMATOS}
                        textoApoio="Todo orçamento sai nos dois, para baixar na plataforma e no link do cliente."
                        desenhar={(formato) => <MiniaturaFormato formato={formato} cor={escolhas.cor_principal} />}
                    />

                    {personalizavel ? null : (
                        <Aviso>
                            No seu plano dá para mudar o logo, a cor principal e o PDF do WhatsApp. Cor de apoio, fonte,
                            modelo e campos vêm nos planos com template próprio.
                        </Aviso>
                    )}

                    <CampoCor
                        controle={control}
                        nome="cor_secundaria"
                        rotulo="Cor de apoio"
                        cores={CORES_SECUNDARIAS}
                        rotuloSemCor="Sem cor de apoio"
                        disabled={!personalizavel}
                    />
                    <OpcoesModelo
                        controle={control}
                        nome="fonte"
                        rotulo="Fonte"
                        opcoes={AjustesUtils.FONTES}
                        disabled={!personalizavel}
                        desenhar={(fonte) => (
                            <span
                                className={styles.amostra}
                                style={{ fontFamily: `"${FAMILIAS_FONTE[fonte]}"` }}
                                aria-hidden="true"
                            >
                                Aa
                            </span>
                        )}
                    />
                    <OpcoesModelo
                        controle={control}
                        nome="layout"
                        rotulo="Modelo do PDF"
                        opcoes={AjustesUtils.LAYOUTS}
                        disabled={!personalizavel}
                        desenhar={(layout) => <MiniaturaLayout layout={layout} cor={escolhas.cor_principal} />}
                    />
                    <CamposVisiveis controle={control} disabled={!personalizavel} />
                </Folha>

                <PreviaModelo
                    conteudo={exemplo}
                    aparencia={{ ...escolhas, logo_url }}
                    comMarcaDagua={com_marca_dagua}
                    formatoEnvio={escolhas.formato_envio}
                />
            </div>

            <div className={styles.rodape}>
                {salvarTemplate.isError ? (
                    <Aviso variante="erro">{extrairMensagemErro(salvarTemplate.error)}</Aviso>
                ) : null}

                {formState.isDirty ? (
                    <div className={`${styles.barra} ds-entrada`}>
                        <span>Mudanças ainda não salvas</span>
                        <Botao variante="texto" disabled={salvarTemplate.isPending} onClick={desfazer}>
                            Desfazer
                        </Botao>
                        <Botao type="submit" carregando={salvarTemplate.isPending}>
                            Salvar
                        </Botao>
                    </div>
                ) : salvarTemplate.isSuccess ? (
                    <Aviso variante="sucesso">Salvo. Vale para os próximos PDFs; os que já saíram não mudam.</Aviso>
                ) : null}
            </div>
        </form>
    );
}
