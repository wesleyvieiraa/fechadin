import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import styles from "../styles/BotaoTema.module.css";
import * as TemaUtil from "../utils/tema";

/** Alterna entre o tema claro e o escuro; sem escolha, a tela acompanha o aparelho. */
export default function BotaoTema() {
    const [tema, setTema] = useState(TemaUtil.lerAtual);
    const outroTema: TemaUtil.Tema = tema === "escuro" ? "claro" : "escuro";
    const Icone = tema === "escuro" ? Sun : Moon;

    useEffect(() => TemaUtil.acompanhar(() => setTema(TemaUtil.lerAtual())), []);

    const alternar = () => {
        TemaUtil.escolher(outroTema);
        setTema(outroTema);
    };

    return (
        <button
            type="button"
            className={styles.botao}
            aria-label={`Usar tema ${outroTema}`}
            title={`Usar tema ${outroTema}`}
            onClick={alternar}
        >
            <Icone size={22} aria-hidden="true" />
        </button>
    );
}
