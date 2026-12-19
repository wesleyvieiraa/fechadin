import type { UsuarioLogado } from "@fechadin/shared";
import { Eye, LogOut, PencilLine } from "lucide-react";

import { useLogout } from "../../queries/autenticacao.queries";
import styles from "../../styles/FaixaSuporte.module.css";

const FORMATO_HORA = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
});

/** Faixa fixa no topo da sessão aberta pelo admin: de quem é a conta, o modo e o botão de sair. */
export default function FaixaSuporte({ usuario }: { usuario: UsuarioLogado }) {
    const logout = useLogout();
    const { suporte } = usuario;

    if (!suporte) {
        return null;
    }

    const Icone = suporte.somente_leitura ? Eye : PencilLine;

    return (
        <div className={`${styles.faixa} ds-entrada`} role="status">
            <span className={styles.modo}>
                <Icone size={16} aria-hidden="true" />
                {suporte.somente_leitura ? "Só para ver" : "Pode alterar"}
            </span>
            <p className={styles.texto}>
                <strong>Modo suporte:</strong> você está na conta de {usuario.empresa_nome} como{" "}
                {suporte.administrador_nome}. Tudo fica registrado. Vale até{" "}
                {FORMATO_HORA.format(new Date(suporte.termina_em))}.
            </p>
            <button type="button" className={styles.sair} disabled={logout.isPending} onClick={() => logout.mutate()}>
                <LogOut size={18} aria-hidden="true" />
                Sair do modo suporte
            </button>
        </div>
    );
}
