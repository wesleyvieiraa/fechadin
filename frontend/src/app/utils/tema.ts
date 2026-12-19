export type Tema = "claro" | "escuro";

/** Mesma chave e mesmas cores do script do `index.html`, que aplica o tema antes da primeira pintura. */
const CHAVE_TEMA = "fechadin:tema";
const CORES_BARRA: Record<Tema, string> = { claro: "#2b2d33", escuro: "#121317" };

const preferenciaSistema = window.matchMedia("(prefers-color-scheme: dark)");

const lerSistema = (): Tema => (preferenciaSistema.matches ? "escuro" : "claro");

const lerEscolha = (): Tema | null => {
    try {
        const escolha = localStorage.getItem(CHAVE_TEMA);

        return escolha === "claro" || escolha === "escuro" ? escolha : null;
    } catch {
        return null;
    }
};

const aplicar = (tema: Tema) => {
    document.documentElement.dataset.tema = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", CORES_BARRA[tema]);
};

export const lerAtual = (): Tema => (document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro");

/** Escolher o mesmo tema do aparelho apaga a escolha, e a tela volta a acompanhar o aparelho. */
export const escolher = (tema: Tema) => {
    try {
        if (tema === lerSistema()) {
            localStorage.removeItem(CHAVE_TEMA);
        } else {
            localStorage.setItem(CHAVE_TEMA, tema);
        }
    } catch {
        // Sem armazenamento a escolha vale só até recarregar.
    }

    aplicar(tema);
};

/** Avisa quando o aparelho ou outra aba muda o tema; devolve a função que cancela. */
export const acompanhar = (aoMudar: () => void) => {
    const atualizar = () => {
        aplicar(lerEscolha() ?? lerSistema());
        aoMudar();
    };

    preferenciaSistema.addEventListener("change", atualizar);
    window.addEventListener("storage", atualizar);

    return () => {
        preferenciaSistema.removeEventListener("change", atualizar);
        window.removeEventListener("storage", atualizar);
    };
};
