import type { OrcamentoPublico } from "@fechadin/shared";
import { CalendarX2, FileClock } from "lucide-react";

import styles from "../../styles/LinkIndisponivel.module.css";
import LinkDuvida from "./LinkDuvida";

type PropsLinkIndisponivel = Exclude<OrcamentoPublico, { situacao: "disponivel" }>;

const TEXTOS = {
    vencido: {
        Icone: CalendarX2,
        titulo: "Este orçamento venceu",
        mensagem: (empresa: string) => `O prazo acabou, e os valores podem ter mudado. Peça um novo para ${empresa}.`,
        pedido: "Oi. O orçamento que você me mandou venceu. Pode me enviar um novo?",
    },
    atualizado: {
        Icone: FileClock,
        titulo: "Este orçamento foi atualizado",
        mensagem: (empresa: string) => `Existe uma versão mais nova. Peça o link novo para ${empresa}.`,
        pedido: "Oi. Pode me mandar o link novo do orçamento?",
    },
};

/** Explica por que o link não mostra mais o orçamento e como falar com a empresa. */
export default function LinkIndisponivel({ situacao, empresa }: PropsLinkIndisponivel) {
    const { Icone, titulo, mensagem, pedido } = TEXTOS[situacao];

    return (
        <main className={`${styles.pagina} ds-entrada`}>
            <span className={styles.icone}>
                <Icone size={34} aria-hidden="true" />
            </span>
            <h1>{titulo}</h1>
            <p>{mensagem(empresa.nome)}</p>
            <LinkDuvida telefone={empresa.telefone} texto={pedido} rotulo="Falar com a empresa" />
        </main>
    );
}
