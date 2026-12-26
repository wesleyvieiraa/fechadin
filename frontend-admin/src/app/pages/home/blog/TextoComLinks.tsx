import { separarTrechos } from "@fechadin/shared";

import { Constants } from "../../../utils/Constants";

/** Texto do post com os links do site, que abrem em outra aba. */
export default function TextoComLinks({ texto }: { texto: string }) {
    return separarTrechos(texto).map((trecho, posicao) =>
        trecho.caminho ? (
            <a key={posicao} href={`${Constants.urlSite}${trecho.caminho}`} target="_blank" rel="noreferrer">
                {trecho.texto}
            </a>
        ) : (
            trecho.texto
        ),
    );
}
