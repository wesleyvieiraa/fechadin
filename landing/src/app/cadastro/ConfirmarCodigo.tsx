"use client";

import {
    aplicarMascaraTelefone,
    type DadosCadastro,
    type DadosFormularioCadastro,
    esquemaLoginWhatsapp,
    formatarContagem,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import * as CadastroApi from "../../utils/cadastro.api";
import { URL_PLATAFORMA } from "../../utils/constantes";
import { registrarCadastro } from "../../utils/medicao";
import { lerAtribuicao, lerCupom, lerOrigem } from "../../utils/origem";
import { limparRascunho } from "../../utils/rascunho";
import styles from "./Cadastro.module.css";
import CampoCodigo from "./CampoCodigo";

const esquemaCodigoCadastro = esquemaLoginWhatsapp.pick({ codigo: true });

type PropsConfirmarCodigo = {
    dados: DadosFormularioCadastro;
    /** Espera para reenviar, com o tempo informado pelo servidor. */
    espera: { restantes: number; iniciar: (segundos: number) => void };
    aoVoltar: () => void;
};

export default function ConfirmarCodigo({ dados, espera, aoVoltar }: PropsConfirmarCodigo) {
    const [reenviando, setReenviando] = useState(false);
    const [codigoReenviado, setCodigoReenviado] = useState(false);
    const [contaCriada, setContaCriada] = useState(false);

    const {
        control,
        handleSubmit,
        setError,
        clearErrors,
        formState: { errors, isSubmitting },
    } = useForm<Pick<DadosCadastro, "codigo">>({
        resolver: zodResolver(esquemaCodigoCadastro),
        defaultValues: { codigo: "" },
    });

    const confirmar = handleSubmit(async ({ codigo }) => {
        setCodigoReenviado(false);

        try {
            const atribuicao = lerAtribuicao();

            await CadastroApi.cadastrar({ ...dados, codigo, origem: lerOrigem(), atribuicao, cupom: lerCupom() });
            registrarCadastro(atribuicao.evento_id);
            limparRascunho();
            setContaCriada(true);
            window.location.assign(URL_PLATAFORMA);
        } catch (erro) {
            setError("root", { message: (erro as Error).message });
        }
    });

    const reenviar = async () => {
        setReenviando(true);
        setCodigoReenviado(false);
        clearErrors();

        try {
            const { aguardar_segundos, enviado } = await CadastroApi.pedirCodigo(dados);

            espera.iniciar(aguardar_segundos);
            setCodigoReenviado(enviado);
        } catch (erro) {
            setError("root", { message: (erro as Error).message });
        } finally {
            setReenviando(false);
        }
    };

    const textoReenviar = reenviando ? "Enviando..." : "Reenviar código";

    return (
        <form className={styles.formulario} onSubmit={(evento) => void confirmar(evento)} noValidate>
            <div>
                <h1 className={styles.titulo}>Confirme seu WhatsApp</h1>
                <p className={styles.apoio}>
                    Mandamos um código de 6 dígitos para {aplicarMascaraTelefone(dados.whatsapp)}. Ele vale por 10
                    minutos.
                </p>
            </div>

            <CampoCodigo controle={control} />

            {errors.root ? (
                <div className={styles.aviso} role="alert">
                    {errors.root.message}
                </div>
            ) : null}
            {codigoReenviado ? <p role="status">Código reenviado.</p> : null}

            <button type="submit" className={styles.botao} disabled={isSubmitting || contaCriada}>
                {isSubmitting || contaCriada ? "Criando sua conta..." : "Criar conta"}
            </button>

            <div className={styles.acoesCodigo}>
                <button type="button" className={styles.botaoTexto} onClick={aoVoltar}>
                    Corrigir os dados
                </button>
                <button
                    type="button"
                    className={`${styles.botaoTexto} ${styles.reenviar}`}
                    disabled={reenviando || espera.restantes > 0}
                    onClick={() => void reenviar()}
                >
                    {espera.restantes > 0 ? `Reenviar código em ${formatarContagem(espera.restantes)}` : textoReenviar}
                </button>
            </div>
        </form>
    );
}
