import {
    aplicarMascaraDocumento,
    aplicarMascaraTelefone,
    type DadosOrcamento,
    esquemaOrcamento,
    type Orcamento,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import type { UseMutationResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { type DefaultValues, useForm } from "react-hook-form";
import { useNavigate } from "react-router";

import TopoPagina from "../../../components/TopoPagina";
import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import BarraAcoes from "../../../components/BarraAcoes";
import CampoNumero from "../../../components/CampoNumero";
import CampoPercentual from "../../../components/CampoPercentual";
import CampoTexto from "../../../components/CampoTexto";
import CampoTextoLongo from "../../../components/CampoTextoLongo";
import Folha from "../../../components/Folha";
import { useRascunho } from "../../../hooks/useRascunho";
import styles from "../../../styles/FormularioOrcamento.module.css";
import { extrairMensagemErro } from "../../../utils/alerts";
import * as RascunhoUtil from "../../../utils/rascunho";
import ItensOrcamento from "./ItensOrcamento";
import ResumoTotais from "./ResumoTotais";
import ValorParcela from "./ValorParcela";

type PropsFormularioOrcamento = {
    titulo: string;
    rotuloEnviar: string;
    /** Texto do botão que volta o formulário aos valores iniciais. */
    rotuloDescartar: string;
    valoresIniciais: DefaultValues<DadosOrcamento>;
    usuarioId: string;
    /** Identifica, neste navegador, o que foi digitado e ainda não foi salvo. */
    nomeRascunho: string;
    salvarOrcamento: UseMutationResult<Orcamento, Error, DadosOrcamento>;
    voltar?: { para: string; rotulo: string };
    /** Conteúdo entre o título e o formulário. */
    children?: ReactNode;
};

/** Formulário da criação e da edição; depois de salvar, abre o orçamento. */
export default function FormularioOrcamento({
    titulo,
    rotuloEnviar,
    rotuloDescartar,
    valoresIniciais,
    usuarioId,
    nomeRascunho,
    salvarOrcamento,
    voltar,
    children,
}: PropsFormularioOrcamento) {
    const navegar = useNavigate();

    const formulario = useForm<DadosOrcamento>({
        resolver: zodResolver(esquemaOrcamento),
        defaultValues: {
            ...valoresIniciais,
            ...RascunhoUtil.ler<DadosOrcamento>(usuarioId, nomeRascunho),
        },
    });

    const limparRascunho = useRascunho(formulario, usuarioId, nomeRascunho);

    const concluir = (orcamentoId: string) => {
        limparRascunho();
        void navegar(`/orcamentos/${orcamentoId}`, { replace: true });
    };

    const descartar = () => {
        formulario.reset(valoresIniciais);
        salvarOrcamento.reset();
        limparRascunho();
    };

    const enviar = formulario.handleSubmit((dados) =>
        salvarOrcamento.mutate(dados, { onSuccess: ({ id }) => concluir(id) }),
    );

    return (
        <div className={styles.pagina}>
            <TopoPagina titulo={titulo} voltar={voltar}>
                <Botao variante="texto" disabled={salvarOrcamento.isPending} onClick={descartar}>
                    {rotuloDescartar}
                </Botao>
            </TopoPagina>
            {children}

            <form className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
                <Folha titulo="Cliente" ordem={1}>
                    <div className={styles.linhaDupla}>
                        <CampoTexto
                            controle={formulario.control}
                            nome="cliente.nome"
                            rotulo="Nome"
                            autoComplete="off"
                            maxLength={120}
                        />
                        <CampoTexto
                            controle={formulario.control}
                            nome="cliente.telefone"
                            rotulo="Telefone (opcional)"
                            tipo="tel"
                            formatar={aplicarMascaraTelefone}
                            autoComplete="off"
                        />
                        <CampoTexto
                            controle={formulario.control}
                            nome="cliente.email"
                            rotulo="E-mail (opcional)"
                            tipo="email"
                            autoComplete="off"
                        />
                        <CampoTexto
                            controle={formulario.control}
                            nome="cliente.documento"
                            rotulo="CPF ou CNPJ (opcional)"
                            formatar={aplicarMascaraDocumento}
                            autoComplete="off"
                        />
                    </div>
                </Folha>

                <Folha titulo="Itens" ordem={2}>
                    <ItensOrcamento controle={formulario.control} />
                    <ResumoTotais controle={formulario.control} />
                </Folha>

                <Folha titulo="Condições" ordem={3}>
                    <div className={styles.linhaDupla}>
                        <CampoTexto
                            controle={formulario.control}
                            nome="pagamento"
                            rotulo="Forma de pagamento"
                            placeholder="Como você vai receber"
                            autoComplete="off"
                        />
                        <CampoNumero controle={formulario.control} nome="validade_dias" rotulo="Validade, em dias" />
                        <CampoNumero
                            controle={formulario.control}
                            nome="parcelas"
                            rotulo="Parcelas no cartão (opcional)"
                            textoApoio="Divide o total do orçamento."
                            placeholder="Ex.: 12"
                        />
                        <CampoPercentual
                            controle={formulario.control}
                            nome="acrescimo_percentual"
                            rotulo="Acréscimo no parcelado, em %"
                            textoApoio="Quanto o total aumenta. Use 0 para sem juros."
                            placeholder="Ex.: 10"
                        />
                    </div>
                    <ValorParcela controle={formulario.control} />
                    <CampoTextoLongo
                        controle={formulario.control}
                        nome="observacoes"
                        rotulo="Observações (opcional)"
                        placeholder="Ex.: material incluso, garantia de 90 dias"
                        rows={3}
                    />
                </Folha>

                <BarraAcoes>
                    {salvarOrcamento.isError ? (
                        <Aviso variante="erro">{extrairMensagemErro(salvarOrcamento.error)}</Aviso>
                    ) : null}
                    <Botao type="submit" className={styles.enviar} carregando={salvarOrcamento.isPending}>
                        {rotuloEnviar}
                    </Botao>
                </BarraAcoes>
            </form>
        </div>
    );
}
