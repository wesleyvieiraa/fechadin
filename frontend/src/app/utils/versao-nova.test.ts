import { describe, expect, it, vi } from "vitest";

import { baixarVersaoMaisRecente } from "./versao-nova";

class ServiceWorkerFalso extends EventTarget {
    state = "installing";

    mudarEstado(estado: string) {
        this.state = estado;
        this.dispatchEvent(new Event("statechange"));
    }
}

const criarRegistro = (update: () => Promise<unknown>, installing: ServiceWorkerFalso | null = null) =>
    ({ update, installing }) as unknown as ServiceWorkerRegistration;

describe("baixarVersaoMaisRecente", () => {
    it("aguarda a instalação da versão encontrada", async () => {
        const serviceWorker = new ServiceWorkerFalso();
        const aoConcluir = vi.fn();
        const espera = baixarVersaoMaisRecente(criarRegistro(async () => undefined, serviceWorker)).then(aoConcluir);

        await new Promise((concluir) => setTimeout(concluir, 10));
        expect(aoConcluir).not.toHaveBeenCalled();

        serviceWorker.mudarEstado("installed");
        await espera;
        expect(aoConcluir).toHaveBeenCalledOnce();
    });

    it("conclui quando não há versão mais nova", async () => {
        const update = vi.fn(async () => undefined);

        await baixarVersaoMaisRecente(criarRegistro(update));

        expect(update).toHaveBeenCalledOnce();
    });

    it("conclui sem erro quando a busca falha", async () => {
        const registro = criarRegistro(() => Promise.reject(new TypeError("sem rede")));

        await expect(baixarVersaoMaisRecente(registro)).resolves.toBeUndefined();
    });

    it("conclui no limite de espera quando a instalação não termina", async () => {
        const registro = criarRegistro(async () => undefined, new ServiceWorkerFalso());

        await expect(baixarVersaoMaisRecente(registro, 10)).resolves.toBeUndefined();
    });
});
