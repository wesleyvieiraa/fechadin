import { separarTrechos } from "@fechadin/shared";
import Link from "next/link";

/** Texto de um bloco, com os links internos escritos como `[texto](/caminho/)`. */
export default function TextoPost({ texto }: { texto: string }) {
    return separarTrechos(texto).map((trecho, posicao) =>
        trecho.caminho ? (
            <Link key={posicao} href={trecho.caminho}>
                {trecho.texto}
            </Link>
        ) : (
            trecho.texto
        ),
    );
}
