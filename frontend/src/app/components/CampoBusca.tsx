import { Search } from "lucide-react";

import styles from "../styles/CampoBusca.module.css";

type PropsCampoBusca = {
    rotulo: string;
    placeholder: string;
    valor: string;
    aoMudar: (texto: string) => void;
    className?: string;
};

/** Busca de lista, com a lupa; o rótulo só é lido pelo leitor de tela. */
export default function CampoBusca({ rotulo, placeholder, valor, aoMudar, className = "" }: PropsCampoBusca) {
    return (
        <label className={`${styles.busca} ${className}`}>
            <Search size={20} aria-hidden="true" />
            <input
                type="search"
                aria-label={rotulo}
                placeholder={placeholder}
                maxLength={100}
                value={valor}
                onChange={(evento) => aoMudar(evento.target.value)}
            />
        </label>
    );
}
