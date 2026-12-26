"use client";

import {
    aplicarMascaraTelefone,
    type DadosFormularioCadastro,
    esquemaDadosCadastro,
    OPCOES_RAMO_ATIVIDADE,
    type OpcoesCadastro,
    RamoAtividade,
    TAMANHO_MAXIMO_RAMO_OUTRO,
} from "@fechadin/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import * as CadastroApi from "../../utils/cadastro.api";
import { URL_PLATAFORMA } from "../../utils/constantes";
import { lerRascunho, type RascunhoCadastro, salvarRascunho } from "../../utils/rascunho";
import styles from "./Cadastro.module.css";
import Campo from "./Campo";
import CampoSenha from "./CampoSenha";
import EscolhaPlano from "./EscolhaPlano";

type PropsFormularioCadastro = {
    aoEnviarCodigo: (dados: DadosFormularioCadastro, aguardarSegundos: number) => void;
};

export default function FormularioCadastro({ aoEnviarCodigo }: PropsFormularioCadastro) {
    const [opcoes, setOpcoes] = useState<OpcoesCadastro | null>(null);
    const [erroOpcoes, setErroOpcoes] = useState(false);
    const [tentativa, setTentativa] = useState(0);

    const {
        control,
        register,
        handleSubmit,
        setValue,
        setError,
        subscribe,
        formState: { errors, isSubmitting },
    } = useForm<DadosFormularioCadastro>({
        resolver: zodResolver(esquemaDadosCadastro),
        defaultValues: { nome: "", email: "", whatsapp: "", ramo_outro: "", senha: "" },
    });

    useEffect(() => {
        const carregar = async () => {
            try {
                setOpcoes(await CadastroApi.buscarOpcoes());
            } catch {
                setErroOpcoes(true);
            }
        };

        void carregar();
    }, [tentativa]);

    /** O rascunho só existe no navegador: entra depois da montagem, para o HTML estático não divergir. */
    useEffect(() => {
        for (const [campo, valor] of Object.entries(lerRascunho())) {
            setValue(campo as keyof RascunhoCadastro, valor);
        }

        return subscribe({ formState: { values: true }, callback: ({ values }) => salvarRascunho(values) });
    }, [setValue, subscribe]);

    /** O plano da URL vale mais que o do rascunho; um plano que saiu de venda não fica marcado. */
    useEffect(() => {
        if (!opcoes) {
            return;
        }

        const planoUrl = new URLSearchParams(window.location.search).get("plano");
        const candidatos = [planoUrl, lerRascunho().plano_id];
        const plano = candidatos
            .map((planoId) => opcoes.planos.find(({ id }) => id === planoId))
            .find((encontrado) => encontrado !== undefined);

        setValue("plano_id", plano?.id ?? "");
    }, [opcoes, setValue]);

    const ramo = useWatch({ control, name: "ramo" });

    const enviar = handleSubmit(async (dados) => {
        try {
            const { aguardar_segundos } = await CadastroApi.pedirCodigo(dados);

            aoEnviarCodigo(dados, aguardar_segundos);
        } catch (erro) {
            setError("root", { message: (erro as Error).message });
        }
    });

    return (
        <form className={styles.formulario} onSubmit={(evento) => void enviar(evento)} noValidate>
            <div>
                <h1 className={styles.titulo}>Crie sua conta</h1>
                <p className={styles.apoio}>
                    Sem cartão de crédito. Já tem conta? <a href={`${URL_PLATAFORMA}/entrar`}>Entrar</a>
                </p>
            </div>

            <Campo rotulo="Seu nome" mensagemErro={errors.nome?.message}>
                {(atributos) => <input {...atributos} {...register("nome")} autoComplete="name" maxLength={120} />}
            </Campo>
            <Campo rotulo="E-mail" mensagemErro={errors.email?.message}>
                {(atributos) => <input {...atributos} {...register("email")} type="email" autoComplete="email" />}
            </Campo>
            <Campo
                rotulo="WhatsApp"
                textoApoio="É deste número que você vai mandar os pedidos. Enviamos um código para confirmar."
                mensagemErro={errors.whatsapp?.message}
            >
                {(atributos) => (
                    <input
                        {...atributos}
                        {...register("whatsapp", {
                            onChange: (evento: { target: { value: string } }) =>
                                setValue("whatsapp", aplicarMascaraTelefone(evento.target.value)),
                        })}
                        type="tel"
                        autoComplete="tel-national"
                        placeholder="(42) 99999-1234"
                    />
                )}
            </Campo>
            <Campo rotulo="Ramo de atividade" mensagemErro={errors.ramo?.message}>
                {(atributos) => (
                    <select {...atributos} {...register("ramo")} defaultValue="">
                        <option value="" disabled>
                            Escolha
                        </option>
                        {OPCOES_RAMO_ATIVIDADE.map(({ valor, rotulo }) => (
                            <option key={valor} value={valor}>
                                {rotulo}
                            </option>
                        ))}
                    </select>
                )}
            </Campo>
            {ramo === RamoAtividade.OUTRO ? (
                <Campo rotulo="Qual é o seu ramo?" mensagemErro={errors.ramo_outro?.message}>
                    {(atributos) => (
                        <input
                            {...atributos}
                            {...register("ramo_outro")}
                            placeholder="Ex.: toldos e coberturas"
                            maxLength={TAMANHO_MAXIMO_RAMO_OUTRO}
                        />
                    )}
                </Campo>
            ) : null}
            <Campo rotulo="Senha" textoApoio="8 caracteres ou mais." mensagemErro={errors.senha?.message}>
                {(atributos) => <CampoSenha {...atributos} {...register("senha")} autoComplete="new-password" />}
            </Campo>

            {opcoes ? (
                <EscolhaPlano opcoes={opcoes} registro={register("plano_id")} mensagemErro={errors.plano_id?.message} />
            ) : null}
            {!opcoes && !erroOpcoes ? <p role="status">Carregando os planos...</p> : null}
            {!opcoes && erroOpcoes ? (
                <div className={styles.aviso} role="alert">
                    Não foi possível carregar os planos.{" "}
                    <button
                        type="button"
                        className={styles.botaoTexto}
                        onClick={() => {
                            setErroOpcoes(false);
                            setTentativa(tentativa + 1);
                        }}
                    >
                        Tentar de novo
                    </button>
                </div>
            ) : null}

            <div>
                <label className={styles.aceite}>
                    <input type="checkbox" {...register("aceite_termos")} />
                    <span>
                        Li e aceito os{" "}
                        <a href="/termos/" target="_blank">
                            termos de uso
                        </a>
                        , a{" "}
                        <a href="/privacidade/" target="_blank">
                            política de privacidade
                        </a>
                        , a{" "}
                        <a href="/cookies/" target="_blank">
                            política de cookies
                        </a>{" "}
                        e o{" "}
                        <a href="/dpa/" target="_blank">
                            acordo de tratamento de dados
                        </a>
                        .
                    </span>
                </label>
                {errors.aceite_termos ? (
                    <span className={styles.erro} role="alert">
                        {errors.aceite_termos.message}
                    </span>
                ) : null}
            </div>

            {errors.root ? (
                <div className={styles.aviso} role="alert">
                    {errors.root.message}
                </div>
            ) : null}

            <button type="submit" className={styles.botao} disabled={isSubmitting || !opcoes}>
                {isSubmitting ? "Enviando..." : "Receber código"}
            </button>
        </form>
    );
}
