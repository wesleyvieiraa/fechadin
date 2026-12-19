"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { type EscolhaCookies, EVENTO_CONSENTIMENTO, lerConsentimento } from "../../utils/consentimento";
import { aplicarConsentimento, registrarVisualizacao } from "../../utils/medicao";

/** Liga as ferramentas já consentidas, ouve as mudanças do aviso e conta as trocas de página no Pixel. */
export default function Medicao() {
    const caminho = usePathname();
    const primeiraPagina = useRef(true);

    useEffect(() => {
        const consentimento = lerConsentimento();

        if (consentimento) {
            aplicarConsentimento(consentimento);
        }

        const mudar = (evento: Event) => aplicarConsentimento((evento as CustomEvent<EscolhaCookies>).detail);

        window.addEventListener(EVENTO_CONSENTIMENTO, mudar);

        return () => window.removeEventListener(EVENTO_CONSENTIMENTO, mudar);
    }, []);

    useEffect(() => {
        if (primeiraPagina.current) {
            primeiraPagina.current = false;

            return;
        }

        registrarVisualizacao();
    }, [caminho]);

    return null;
}
