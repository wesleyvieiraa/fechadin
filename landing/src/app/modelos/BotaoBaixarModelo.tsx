"use client";

import type { DadosItemOrcamento } from "@fechadin/shared";
import { useState } from "react";

import { registrarEvento } from "../../utils/medicao";
import { baixarPdfOrcamento } from "../../utils/pdf-orcamento";
import styles from "../_componentes/Pagina.module.css";

type PropsBotaoBaixarModelo = {
    /** Vazio no modelo em branco. */
    endereco: string;
    nomeEmpresa: string;
    cliente: string;
    itens: DadosItemOrcamento[];
    pagamento: string;
    observacoes: string;
};

/** Gera o PDF do modelo no navegador na hora do clique; o jsPDF só é baixado aqui. */
export default function BotaoBaixarModelo({
    endereco,
    nomeEmpresa,
    cliente,
    itens,
    pagamento,
    observacoes,
}: PropsBotaoBaixarModelo) {
    const [gerando, setGerando] = useState(false);
    const [erro, setErro] = useState(false);

    const baixar = async () => {
        setGerando(true);
        setErro(false);

        try {
            await baixarPdfOrcamento(
                {
                    numero: 1,
                    prestador: { nome: nomeEmpresa, telefone: "", email: "" },
                    cliente: { nome: cliente, telefone: "" },
                    itens,
                    desconto_centavos: 0,
                    validade_dias: 15,
                    pagamento,
                    observacoes,
                },
                `modelo-de-orcamento-${endereco || "em-branco"}.pdf`,
            );
            registrarEvento("modelo_baixado", { modelo: endereco || "em_branco" });
        } catch {
            setErro(true);
        } finally {
            setGerando(false);
        }
    };

    return (
        <>
            <button type="button" className={styles.botaoSecundario} onClick={() => void baixar()} disabled={gerando}>
                {gerando ? "Gerando..." : "Baixar PDF"}
            </button>
            {erro ? <span role="alert">Não consegui gerar o PDF. Tente de novo.</span> : null}
        </>
    );
}
