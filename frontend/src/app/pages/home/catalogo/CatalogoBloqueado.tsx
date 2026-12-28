import { PapelUsuario, type UsuarioLogado } from "@fechadin/shared";
import { Tags } from "lucide-react";

import LinkBotao from "../../../components/LinkBotao";
import styles from "../../../styles/ListaCatalogo.module.css";
import TopoCatalogo from "./TopoCatalogo";

/** Convite de upgrade; só o dono da conta abre a tela de planos. */
export default function CatalogoBloqueado({ usuario }: { usuario: UsuarioLogado }) {
    return (
        <div className={styles.pagina}>
            <TopoCatalogo />

            <section className={`${styles.vazio} ds-entrada`}>
                <span className={styles.icone}>
                    <Tags size={36} aria-hidden="true" />
                </span>
                <h2>Seus preços sempre à mão</h2>
                <p>
                    Com o catálogo, você só fala o serviço no áudio e o preço entra sozinho no orçamento. O plano{" "}
                    {usuario.plano_nome} não inclui esse recurso.
                </p>
                {usuario.papel === PapelUsuario.DONO ? (
                    <LinkBotao para="/ajustes/assinatura">Ver planos</LinkBotao>
                ) : (
                    <p>Peça ao dono da conta para trocar de plano.</p>
                )}
            </section>
        </div>
    );
}
