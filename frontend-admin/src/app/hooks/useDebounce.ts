import { useEffect, useState } from "react";

/** Devolve o valor só depois que ele para de mudar pelo tempo informado. */
export const useDebounce = <Valor>(valor: Valor, esperaMs = 300): Valor => {
    const [valorEstavel, setValorEstavel] = useState(valor);

    useEffect(() => {
        const temporizador = setTimeout(() => setValorEstavel(valor), esperaMs);

        return () => clearTimeout(temporizador);
    }, [valor, esperaMs]);

    return valorEstavel;
};
