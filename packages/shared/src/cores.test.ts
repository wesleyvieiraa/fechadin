import { expect, it } from "vitest";

import { CORES_MARCA, escolherCorTexto } from "./cores";

it("escolhe o texto legível sobre a cor da marca", () => {
    expect(CORES_MARCA.map(({ valor }) => escolherCorTexto(valor))).toEqual(CORES_MARCA.map(() => "#ffffff"));
    expect(escolherCorTexto("#ffe000")).toBe("#1a1b1f");
    expect(escolherCorTexto("#ffffff")).toBe("#1a1b1f");
});
