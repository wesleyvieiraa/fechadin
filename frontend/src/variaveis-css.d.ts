import "react";

declare module "react" {
    interface CSSProperties {
        /** Posição do elemento na sequência de entrada (ver `.ds-entrada` em `main.css`). */
        "--ordem"?: number;
        /** Cor da marca da empresa e a cor de texto que contrasta com ela, no link público. */
        "--cor-marca"?: string;
        "--cor-sobre-marca"?: string;
    }
}
