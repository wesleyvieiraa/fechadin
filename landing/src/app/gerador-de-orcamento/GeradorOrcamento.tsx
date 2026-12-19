"use client";

import {
    aplicarMascaraTelefone,
    calcularTotalItem,
    type DadosGeradorOrcamento,
    type DadosItemOrcamento,
    type EntradaGeradorOrcamento,
    esquemaGeradorOrcamento,
    formatarCentavos,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { type ChangeEvent, useEffect, useId, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { registrarEvento } from "../../utils/medicao";
import { baixarPdfOrcamento } from "../../utils/pdf-orcamento";
import estilosChamada from "../_componentes/Chamada.module.css";
import CampoDinheiro from "./CampoDinheiro";
import styles from "./Gerador.module.css";

export type ModeloGerador = {
    endereco: string;
    nome: string;
    itens: DadosItemOrcamento[];
    pagamento: string;
    observacoes: string;
};

const CHAVE_NUMERO = "fechadin-gerador-numero";
const ITEM_VAZIO: DadosItemOrcamento = { descricao: "", quantidade: 1, unidade: "", valor_unitario_centavos: 0 };

const VALORES_INICIAIS: EntradaGeradorOrcamento = {
    prestador: { nome: "", telefone: "", email: "" },
    cliente: { nome: "", telefone: "" },
    itens: [ITEM_VAZIO],
    desconto_centavos: 0,
    validade_dias: 15,
    pagamento: "Pix na aprovação",
    observacoes: "",
};

/** Próximo número do orçamento neste navegador, para os PDFs não saírem todos com o mesmo número. */
const reservarNumero = () => {
    try {
        const numero = Number(localStorage.getItem(CHAVE_NUMERO) ?? "0") + 1;

        localStorage.setItem(CHAVE_NUMERO, String(numero));

        return numero;
    } catch {
        return 1;
    }
};

const montarNomeArquivo = (cliente: string) => {
    const semAcento = cliente.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const endereco = semAcento
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    return `orcamento-${endereco || "cliente"}.pdf`;
};

type PropsGeradorOrcamento = { modelos: ModeloGerador[] };

export default function GeradorOrcamento({ modelos }: PropsGeradorOrcamento) {
    const [baixado, setBaixado] = useState(false);
    const [erroPdf, setErroPdf] = useState(false);
    const idTitulo = useId();

    const {
        control,
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<EntradaGeradorOrcamento, unknown, DadosGeradorOrcamento>({
        resolver: zodResolver(esquemaGeradorOrcamento),
        defaultValues: VALORES_INICIAIS,
    });
    const { fields, append, remove } = useFieldArray({ control, name: "itens" });
    const itens = useWatch({ control, name: "itens" });
    const descontoCentavos = useWatch({ control, name: "desconto_centavos" });

    useEffect(() => {
        const endereco = new URLSearchParams(window.location.search).get("modelo");
        const modelo = modelos.find((opcao) => opcao.endereco === endereco);

        if (modelo) {
            reset({
                ...VALORES_INICIAIS,
                itens: modelo.itens,
                pagamento: modelo.pagamento,
                observacoes: modelo.observacoes,
            });
        }
    }, [modelos, reset]);

    const subtotalCentavos = (itens ?? []).reduce((soma, item) => {
        const quantidade = Number(item?.quantidade);

        return Number.isFinite(quantidade) && quantidade > 0
            ? soma + calcularTotalItem({ quantidade, valor_unitario_centavos: item?.valor_unitario_centavos ?? 0 })
            : soma;
    }, 0);
    const totalCentavos = Math.max(0, subtotalCentavos - (Number(descontoCentavos) || 0));

    const gerar = handleSubmit(async (dados) => {
        setErroPdf(false);

        try {
            await baixarPdfOrcamento({ ...dados, numero: reservarNumero() }, montarNomeArquivo(dados.cliente.nome));
            setBaixado(true);
            registrarEvento("gerador_pdf_baixado", { itens: dados.itens.length });
        } catch {
            setErroPdf(true);
        }
    });

    const aplicarMascara = (evento: ChangeEvent<HTMLInputElement>) => {
        evento.target.value = aplicarMascaraTelefone(evento.target.value);
    };

    return (
        <form className={styles.folha} onSubmit={(evento) => void gerar(evento)} noValidate aria-labelledby={idTitulo}>
            <div className={styles.topoFolha}>
                <h2 id={idTitulo}>Seu orçamento</h2>
                <span className={styles.numero}>Nº 0001</span>
            </div>

            <fieldset className={styles.grupo}>
                <legend>Seus dados</legend>
                <div className={styles.linha}>
                    <div className={styles.campo}>
                        <label htmlFor="prestador-nome">Seu nome ou da empresa</label>
                        <input
                            id="prestador-nome"
                            autoComplete="organization"
                            aria-invalid={Boolean(errors.prestador?.nome)}
                            {...register("prestador.nome")}
                        />
                        {errors.prestador?.nome ? (
                            <span className={styles.erro}>{errors.prestador.nome.message}</span>
                        ) : null}
                    </div>
                    <div className={styles.campo}>
                        <label htmlFor="prestador-telefone">WhatsApp (opcional)</label>
                        <input
                            id="prestador-telefone"
                            inputMode="tel"
                            autoComplete="tel-national"
                            placeholder="(00) 00000-0000"
                            aria-invalid={Boolean(errors.prestador?.telefone)}
                            {...register("prestador.telefone", { onChange: aplicarMascara })}
                        />
                        {errors.prestador?.telefone ? (
                            <span className={styles.erro}>{errors.prestador.telefone.message}</span>
                        ) : null}
                    </div>
                    <div className={styles.campo}>
                        <label htmlFor="prestador-email">E-mail (opcional)</label>
                        <input
                            id="prestador-email"
                            type="email"
                            autoComplete="email"
                            aria-invalid={Boolean(errors.prestador?.email)}
                            {...register("prestador.email")}
                        />
                        {errors.prestador?.email ? (
                            <span className={styles.erro}>{errors.prestador.email.message}</span>
                        ) : null}
                    </div>
                </div>
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Cliente</legend>
                <div className={styles.linha}>
                    <div className={styles.campo}>
                        <label htmlFor="cliente-nome">Nome do cliente</label>
                        <input
                            id="cliente-nome"
                            autoComplete="off"
                            aria-invalid={Boolean(errors.cliente?.nome)}
                            {...register("cliente.nome")}
                        />
                        {errors.cliente?.nome ? (
                            <span className={styles.erro}>{errors.cliente.nome.message}</span>
                        ) : null}
                    </div>
                    <div className={styles.campo}>
                        <label htmlFor="cliente-telefone">Telefone do cliente (opcional)</label>
                        <input
                            id="cliente-telefone"
                            inputMode="tel"
                            autoComplete="off"
                            placeholder="(00) 00000-0000"
                            aria-invalid={Boolean(errors.cliente?.telefone)}
                            {...register("cliente.telefone", { onChange: aplicarMascara })}
                        />
                        {errors.cliente?.telefone ? (
                            <span className={styles.erro}>{errors.cliente.telefone.message}</span>
                        ) : null}
                    </div>
                </div>
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Itens</legend>
                <ol className={styles.itens}>
                    {fields.map((campo, indice) => {
                        const errosItem = errors.itens?.[indice];

                        return (
                            <li key={campo.id} className={styles.item}>
                                <div className={`${styles.campo} ${styles.descricao}`}>
                                    <label htmlFor={`item-${campo.id}-descricao`}>Item {indice + 1}</label>
                                    <input
                                        id={`item-${campo.id}-descricao`}
                                        placeholder="Ex.: troca de tomada"
                                        aria-invalid={Boolean(errosItem?.descricao)}
                                        {...register(`itens.${indice}.descricao`)}
                                    />
                                    {errosItem?.descricao ? (
                                        <span className={styles.erro}>{errosItem.descricao.message}</span>
                                    ) : null}
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor={`item-${campo.id}-quantidade`}>Qtd.</label>
                                    <input
                                        id={`item-${campo.id}-quantidade`}
                                        type="number"
                                        inputMode="decimal"
                                        step="any"
                                        min="0"
                                        aria-invalid={Boolean(errosItem?.quantidade)}
                                        {...register(`itens.${indice}.quantidade`, { valueAsNumber: true })}
                                    />
                                    {errosItem?.quantidade ? (
                                        <span className={styles.erro}>{errosItem.quantidade.message}</span>
                                    ) : null}
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor={`item-${campo.id}-unidade`}>Unidade</label>
                                    <input
                                        id={`item-${campo.id}-unidade`}
                                        placeholder="un, m², h"
                                        aria-invalid={Boolean(errosItem?.unidade)}
                                        {...register(`itens.${indice}.unidade`)}
                                    />
                                </div>
                                <CampoDinheiro
                                    controle={control}
                                    nome={`itens.${indice}.valor_unitario_centavos`}
                                    rotulo="Valor unitário"
                                />
                                <button
                                    type="button"
                                    className={styles.remover}
                                    onClick={() => remove(indice)}
                                    disabled={fields.length === 1}
                                    aria-label={`Remover o item ${indice + 1}`}
                                >
                                    Remover
                                </button>
                            </li>
                        );
                    })}
                </ol>
                {errors.itens?.message ? <span className={styles.erro}>{errors.itens.message}</span> : null}
                <button type="button" className={styles.adicionar} onClick={() => append(ITEM_VAZIO)}>
                    Adicionar item
                </button>
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Condições</legend>
                <div className={styles.linha}>
                    <CampoDinheiro controle={control} nome="desconto_centavos" rotulo="Desconto" />
                    <div className={styles.campo}>
                        <label htmlFor="validade">Validade (dias)</label>
                        <input
                            id="validade"
                            type="number"
                            inputMode="numeric"
                            min="1"
                            aria-invalid={Boolean(errors.validade_dias)}
                            {...register("validade_dias", { valueAsNumber: true })}
                        />
                        {errors.validade_dias ? (
                            <span className={styles.erro}>{errors.validade_dias.message}</span>
                        ) : null}
                    </div>
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pagamento">Forma de pagamento</label>
                    <input id="pagamento" aria-invalid={Boolean(errors.pagamento)} {...register("pagamento")} />
                    {errors.pagamento ? <span className={styles.erro}>{errors.pagamento.message}</span> : null}
                </div>
                <div className={styles.campo}>
                    <label htmlFor="observacoes">Observações (opcional)</label>
                    <textarea
                        id="observacoes"
                        rows={3}
                        placeholder="Prazo, garantia, o que não está incluso"
                        aria-invalid={Boolean(errors.observacoes)}
                        {...register("observacoes")}
                    />
                    {errors.observacoes ? <span className={styles.erro}>{errors.observacoes.message}</span> : null}
                </div>
            </fieldset>

            <div className={styles.rodapeFolha}>
                <p className={styles.total}>
                    <span>Total</span>
                    <strong>{formatarCentavos(totalCentavos)}</strong>
                </p>
                <button type="submit" className={styles.gerar} disabled={isSubmitting}>
                    {isSubmitting ? "Gerando..." : "Baixar orçamento em PDF"}
                </button>
                {erroPdf ? (
                    <p className={styles.erro} role="alert">
                        Não consegui gerar o PDF. Confira a conexão e tente de novo.
                    </p>
                ) : null}
            </div>

            {baixado ? (
                <div className={styles.convite} role="status">
                    <strong>Orçamento baixado.</strong>
                    <p>
                        Da próxima vez, mande um áudio no WhatsApp e receba o PDF com o seu logo, as suas cores e o link
                        para o cliente aprovar.
                    </p>
                    <Link href="/cadastro/" className={estilosChamada.chamada}>
                        Criar conta grátis
                    </Link>
                </div>
            ) : null}
        </form>
    );
}
