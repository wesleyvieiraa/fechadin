import { estaFechado, estaVencido, montarLinkWhatsapp, type Orcamento, StatusOrcamento } from "@fechadin/shared";
import { Check, Eye, Link2, Send } from "lucide-react";
import { useEffect, useState } from "react";

import Aviso from "../../../components/Aviso";
import Botao from "../../../components/Botao";
import LinkBotao from "../../../components/LinkBotao";
import { useMarcarEnviado } from "../../../queries/orcamento.queries";
import styles from "../../../styles/AcoesOrcamento.module.css";
import { ANCORA_PREVIA } from "../../../utils/Constants";
import AcaoPdf from "./AcaoPdf";
import { montarMensagemEnvio } from "./OrcamentosUtils";

const DURACAO_COPIADO_MS = 2500;

/** Envio do link ao cliente, cópia do endereço, prévia e PDF; sem link no plano ou vencido, só o PDF. */
export default function AcoesOrcamento({ orcamento }: { orcamento: Orcamento }) {
    const { status, conteudo, eventos, link_publico } = orcamento;
    const marcarEnviado = useMarcarEnviado(orcamento.id);
    const [copia, setCopia] = useState<"copiado" | "falhou" | null>(null);

    useEffect(() => {
        if (copia !== "copiado") {
            return;
        }

        const espera = setTimeout(() => setCopia(null), DURACAO_COPIADO_MS);

        return () => clearTimeout(espera);
    }, [copia]);

    if (!link_publico || estaVencido(status, conteudo.valido_ate)) {
        return (
            <div className={styles.acoes}>
                <AcaoPdf orcamento={orcamento} />
                <p className={styles.nota}>
                    {link_publico
                        ? "A validade passou, e o link não abre mais para o cliente."
                        : "Seu plano não inclui o link de aprovação. Envie o PDF ao cliente."}
                </p>
            </div>
        );
    }

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(link_publico);
            setCopia("copiado");
            marcarEnviado.mutate();
        } catch {
            setCopia("falhou");
        }
    };

    return (
        <div className={styles.acoes}>
            {estaFechado(status) ? null : (
                <LinkBotao
                    className={styles.enviar}
                    urlExterna={montarLinkWhatsapp(
                        conteudo.cliente.telefone,
                        montarMensagemEnvio(conteudo, link_publico),
                    )}
                    aoClicar={() => marcarEnviado.mutate()}
                >
                    <Send size={20} aria-hidden="true" />
                    Enviar no WhatsApp
                </LinkBotao>
            )}
            <div className={styles.apoio}>
                <Botao variante="secundario" className={styles.copiar} onClick={() => void copiar()}>
                    {copia === "copiado" ? (
                        <Check className="ds-troca" size={20} aria-hidden="true" />
                    ) : (
                        <Link2 size={20} aria-hidden="true" />
                    )}
                    <span aria-live="polite">{copia === "copiado" ? "Copiado" : "Copiar link"}</span>
                </Botao>
                <LinkBotao variante="secundario" urlExterna={`${link_publico}${ANCORA_PREVIA}`}>
                    <Eye size={20} aria-hidden="true" />
                    Ver página
                </LinkBotao>
                <AcaoPdf orcamento={orcamento} variante="secundario" />
            </div>
            {status === StatusOrcamento.GERADO && eventos.length > 0 ? (
                <p className={styles.nota}>
                    O link anterior avisa que o orçamento foi atualizado. Envie o novo para o cliente responder.
                </p>
            ) : null}
            {copia === "falhou" ? (
                <Aviso variante="alerta">
                    Não foi possível copiar. Selecione o link: <span className={styles.endereco}>{link_publico}</span>
                </Aviso>
            ) : null}
        </div>
    );
}
