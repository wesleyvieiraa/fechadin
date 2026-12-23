export type Tema = "claro" | "escuro";

/** Mesma chave e mesmas cores do script do `index.html`, que aplica o tema antes da primeira pintura. */
const CHAVE_TEMA = "fechadin:tema";
const CORES_BARRA: Record<Tema, string> = { claro: "#2b2d33", escuro: "#121317" };

/** Claro enquanto a pessoa não escolhe o escuro, qualquer que seja o tema do aparelho. */
const lerEscolha = (): Tema => {
    try {
        return localStorage.getItem(CHAVE_TEMA) === "escuro" ? "escuro" : "claro";
    } catch {
        return "claro";
    }
};

const aplicar = (tema: Tema) => {
    document.documentElement.dataset.tema = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", CORES_BARRA[tema]);
};

export const lerAtual = (): Tema => (document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro");

/** Aplica o tema e guarda a escolha neste navegador. */
export const escolher = (tema: Tema) => {
    try {
        localStorage.setItem(CHAVE_TEMA, tema);
    } catch {
        // Sem armazenamento a escolha vale só até recarregar.
    }

    aplicar(tema);
};

/** Avisa quando outra aba muda o tema; devolve a função que cancela. */
export const acompanhar = (aoMudar: () => void) => {
    const atualizar = () => {
        aplicar(lerEscolha());
        aoMudar();
    };

    window.addEventListener("storage", atualizar);

    return () => window.removeEventListener("storage", atualizar);
};
