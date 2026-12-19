import { expect, it } from "vitest";

import { obterInicioDoMesBrasilia } from "./datas";

it("acha o começo do mês em Brasília, inclusive na virada do mês e do ano", () => {
    const madrugadaUtc = new Date("2027-01-01T02:00:00Z");

    expect(obterInicioDoMesBrasilia(madrugadaUtc).toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(obterInicioDoMesBrasilia(new Date("2027-01-10T12:00:00Z"), -1).toISOString()).toBe(
        "2026-12-01T03:00:00.000Z",
    );
});
