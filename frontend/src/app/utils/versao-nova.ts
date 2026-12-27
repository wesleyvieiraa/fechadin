const LIMITE_ESPERA_MS = 15 * 1000;

const esperarInstalacao = (serviceWorker: ServiceWorker) =>
    new Promise<void>((concluir) => {
        const verificar = () => {
            if (serviceWorker.state !== "installing") {
                serviceWorker.removeEventListener("statechange", verificar);
                concluir();
            }
        };

        serviceWorker.addEventListener("statechange", verificar);
        verificar();
    });

const buscarEInstalar = async (registro: ServiceWorkerRegistration) => {
    await registro.update();

    if (registro.installing) {
        await esperarInstalacao(registro.installing);
    }
};

/**
 * Procura uma versão mais nova que a que já está esperando e aguarda a instalação dela.
 * Nunca rejeita: sem rede ou passado o limite, resolve e fica valendo a versão que já esperava.
 */
export const baixarVersaoMaisRecente = async (
    registro: ServiceWorkerRegistration,
    limiteEsperaMs = LIMITE_ESPERA_MS,
) => {
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<void>((concluir) => {
        temporizador = setTimeout(concluir, limiteEsperaMs);
    });

    await Promise.race([buscarEInstalar(registro).catch(() => undefined), limite]);
    clearTimeout(temporizador);
};
