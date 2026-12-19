import { ehCelular, montarLinkWhatsapp, montarWaId } from "@fechadin/shared";
import { MessageCircle, Phone } from "lucide-react";

import LinkBotao from "../../components/LinkBotao";

type PropsLinkDuvida = { telefone: string | null; texto: string; rotulo?: string };

/** Abre o WhatsApp da empresa ou, em telefone fixo, a ligação; não aparece sem telefone. */
export default function LinkDuvida({ telefone, texto, rotulo = "Tirar dúvida" }: PropsLinkDuvida) {
    if (!telefone) {
        return null;
    }

    const celular = ehCelular(telefone);
    const Icone = celular ? MessageCircle : Phone;

    return (
        <LinkBotao
            variante="secundario"
            urlExterna={celular ? montarLinkWhatsapp(telefone, texto) : `tel:+${montarWaId(telefone)}`}
        >
            <Icone size={18} aria-hidden="true" />
            {rotulo}
        </LinkBotao>
    );
}
