import { BookUser } from "lucide-react";

import Botao from "../../../components/Botao";
import type { ContatoAgenda } from "./ClientesUtils";

type AgendaAparelho = {
    select: (campos: (keyof ContatoAgenda)[], opcoes: { multiple: boolean }) => Promise<ContatoAgenda[]>;
};

const obterAgenda = () => (navigator as Navigator & { contacts?: AgendaAparelho }).contacts;

/** Abre a agenda do celular; não aparece no navegador que não oferece a escolha de contato. */
export default function BotaoContatos({ aoEscolher }: { aoEscolher: (contato: ContatoAgenda) => void }) {
    const agenda = obterAgenda();

    if (!agenda) {
        return null;
    }

    const escolher = async () => {
        const [contato] = await agenda.select(["name", "tel", "email"], { multiple: false }).catch(() => []);

        if (contato) {
            aoEscolher(contato);
        }
    };

    return (
        <Botao variante="secundario" onClick={() => void escolher()}>
            <BookUser size={20} aria-hidden="true" />
            Puxar dos contatos do celular
        </Botao>
    );
}
