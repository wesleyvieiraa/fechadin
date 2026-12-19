import { PapelUsuario, StatusAssinatura, type UsuarioLogado } from "@fechadin/shared";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { Link } from "react-router";

import styles from "../../styles/AvisoAssinatura.module.css";

const TEXTOS: Partial<Record<StatusAssinatura, string>> = {
    [StatusAssinatura.EM_ATRASO]: "Seu plano venceu. Regularize para não parar de fazer orçamentos.",
    [StatusAssinatura.BLOQUEADA]: "Sua assinatura está parada. Você vê tudo, mas não faz orçamentos novos.",
    [StatusAssinatura.CANCELADA]: "Sua assinatura terminou. Você vê tudo, mas não faz orçamentos novos.",
};

const TEXTO_BLOQUEIO_MANUAL =
    "Sua conta está bloqueada para orçamentos novos. Você vê tudo; fale com o suporte do FechaDin.";

/** Faixa que leva ao plano quando a assinatura precisa de atenção; nos outros casos, nada. */
export default function AvisoAssinatura({ usuario }: { usuario: UsuarioLogado }) {
    const { bloqueio_manual } = usuario;
    const texto = bloqueio_manual ? TEXTO_BLOQUEIO_MANUAL : TEXTOS[usuario.assinatura_status];

    if (!texto) {
        return null;
    }

    const conteudo = (
        <>
            <TriangleAlert size={20} aria-hidden="true" />
            <span>{texto}</span>
        </>
    );

    return usuario.papel === PapelUsuario.DONO && !bloqueio_manual ? (
        <Link to="/ajustes/assinatura" className={`${styles.aviso} ds-entrada`}>
            {conteudo}
            <strong>
                Ver plano
                <ArrowRight size={18} aria-hidden="true" />
            </strong>
        </Link>
    ) : (
        <div className={`${styles.aviso} ds-entrada`}>{conteudo}</div>
    );
}
