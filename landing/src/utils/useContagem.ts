import { useEffect, useState } from "react";

/** Contagem regressiva em segundos; `iniciar` recomeça com o tempo informado pelo servidor. */
export const useContagem = () => {
    const [terminaEm, setTerminaEm] = useState(0);
    const [restantes, setRestantes] = useState(0);

    const iniciar = (segundos: number) => {
        setTerminaEm(Date.now() + segundos * 1000);
        setRestantes(segundos);
    };

    useEffect(() => {
        if (terminaEm === 0) {
            return;
        }

        const intervalo = setInterval(() => {
            const segundos = Math.max(0, Math.ceil((terminaEm - Date.now()) / 1000));

            setRestantes(segundos);

            if (segundos === 0) {
                clearInterval(intervalo);
            }
        }, 500);

        return () => clearInterval(intervalo);
    }, [terminaEm]);

    return { restantes, iniciar };
};
