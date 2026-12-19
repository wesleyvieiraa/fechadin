import { useEffect, useState } from "react";

/** Devolve o valor só depois que ele fica `esperaMs` sem mudar. */
export const useDebounce = <Valor>(valor: Valor, esperaMs = 300): Valor => {
    const [valorEstavel, setValorEstavel] = useState(valor);

    useEffect(() => {
        const espera = setTimeout(() => setValorEstavel(valor), esperaMs);

        return () => clearTimeout(espera);
    }, [valor, esperaMs]);

    return valorEstavel;
};
