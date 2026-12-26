"use client";

import type { DadosFormularioCadastro } from "@fechadin/shared";
import { useState } from "react";

import { useContagem } from "../../utils/useContagem";
import styles from "./Cadastro.module.css";
import ConfirmarCodigo from "./ConfirmarCodigo";
import FormularioCadastro from "./FormularioCadastro";

/** Cadastro em duas etapas; o formulário continua montado para "Corrigir os dados" não perder o que foi digitado. */
export default function Cadastro() {
    const [dados, setDados] = useState<DadosFormularioCadastro | null>(null);
    const espera = useContagem();

    const abrirConfirmacao = (dadosEnviados: DadosFormularioCadastro, aguardarSegundos: number) => {
        espera.iniciar(aguardarSegundos);
        setDados(dadosEnviados);
    };

    return (
        <section className={styles.folha}>
            <div hidden={dados !== null}>
                <FormularioCadastro aoEnviarCodigo={abrirConfirmacao} />
            </div>

            {dados ? <ConfirmarCodigo dados={dados} espera={espera} aoVoltar={() => setDados(null)} /> : null}
        </section>
    );
}
