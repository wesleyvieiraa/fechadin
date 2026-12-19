"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import {
    EVENTO_ABRIR_PREFERENCIAS,
    EVENTO_CONSENTIMENTO,
    type EscolhaCookies,
    lerConsentimento,
    salvarConsentimento,
} from "../../utils/consentimento";
import styles from "./AvisoCookies.module.css";

const NADA_PERMITIDO: EscolhaCookies = { analise: false, anuncios: false };
const TUDO_PERMITIDO: EscolhaCookies = { analise: true, anuncios: true };

const assinarConsentimento = (avisar: () => void) => {
    window.addEventListener(EVENTO_CONSENTIMENTO, avisar);

    return () => window.removeEventListener(EVENTO_CONSENTIMENTO, avisar);
};

/** No HTML estático o aviso não aparece; no navegador, aparece enquanto não houver escolha guardada. */
const lerSemEscolha = () => lerConsentimento() === null;
const lerSemEscolhaNoServidor = () => false;

/** Aviso de cookies: nasce com o não essencial desligado e volta pelo link "Preferências de cookies" do rodapé. */
export default function AvisoCookies() {
    const semEscolha = useSyncExternalStore(assinarConsentimento, lerSemEscolha, lerSemEscolhaNoServidor);
    const [preferenciasAbertas, setPreferenciasAbertas] = useState(false);
    const [detalhando, setDetalhando] = useState(false);
    const [escolha, setEscolha] = useState<EscolhaCookies>(NADA_PERMITIDO);
    const idTitulo = useId();

    useEffect(() => {
        const abrir = () => {
            setEscolha(lerConsentimento() ?? NADA_PERMITIDO);
            setDetalhando(true);
            setPreferenciasAbertas(true);
        };

        window.addEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);

        return () => window.removeEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);
    }, []);

    if (!semEscolha && !preferenciasAbertas) {
        return null;
    }

    const salvar = (escolhaFinal: EscolhaCookies) => {
        salvarConsentimento(escolhaFinal);
        setPreferenciasAbertas(false);
        setDetalhando(false);
    };

    return (
        <section className={styles.aviso} role="dialog" aria-labelledby={idTitulo} aria-modal="false">
            <h2 id={idTitulo} className={styles.titulo}>
                Cookies
            </h2>
            <p className={styles.texto}>
                Usamos cookies necessários para o site funcionar. Com a sua permissão, também medimos as visitas e os
                anúncios. Saiba mais na <Link href="/cookies/">política de cookies</Link>.
            </p>

            {detalhando ? (
                <fieldset className={styles.opcoes}>
                    <legend className={styles.legenda}>Escolha o que permitir</legend>
                    <label className={styles.opcao}>
                        <input type="checkbox" checked disabled />
                        <span>
                            <strong>Necessários</strong> Guardam a sua escolha e o rascunho do cadastro. Sempre ligados.
                        </span>
                    </label>
                    <label className={styles.opcao}>
                        <input
                            type="checkbox"
                            checked={escolha.analise}
                            onChange={(evento) => setEscolha({ ...escolha, analise: evento.target.checked })}
                        />
                        <span>
                            <strong>Análise</strong> Google Analytics: quantas pessoas visitam e quais páginas leem.
                        </span>
                    </label>
                    <label className={styles.opcao}>
                        <input
                            type="checkbox"
                            checked={escolha.anuncios}
                            onChange={(evento) => setEscolha({ ...escolha, anuncios: evento.target.checked })}
                        />
                        <span>
                            <strong>Anúncios</strong> Google Ads e Meta: medem quais anúncios trouxeram cadastros.
                        </span>
                    </label>
                </fieldset>
            ) : null}

            <div className={styles.acoes}>
                {detalhando ? (
                    <button type="button" className={styles.principal} onClick={() => salvar(escolha)}>
                        Salvar escolha
                    </button>
                ) : (
                    <button type="button" className={styles.principal} onClick={() => salvar(TUDO_PERMITIDO)}>
                        Aceitar todos
                    </button>
                )}
                <button type="button" className={styles.secundario} onClick={() => salvar(NADA_PERMITIDO)}>
                    Só os necessários
                </button>
                {detalhando ? null : (
                    <button type="button" className={styles.link} onClick={() => setDetalhando(true)}>
                        Escolher
                    </button>
                )}
            </div>
        </section>
    );
}
