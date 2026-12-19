import { describe, expect, it } from "vitest";

import * as Utils from "./Utils";

describe("formatarMomento", () => {
    const agora = new Date(2026, 0, 1, 15, 0);

    it("usa a hora no mesmo dia, 'ontem' na virada do ano e a data nos outros", () => {
        expect(Utils.formatarMomento(new Date(2026, 0, 1, 9, 5).toISOString(), agora)).toBe("hoje, 09:05");
        expect(Utils.formatarMomento(new Date(2025, 11, 31, 23, 59).toISOString(), agora)).toBe("ontem");
        expect(Utils.formatarMomento(new Date(2025, 11, 12).toISOString(), agora)).toBe("12/12/2025");
        expect(Utils.formatarMomento(new Date(2026, 1, 3).toISOString(), new Date(2026, 5, 1))).toBe("03/02");
    });
});

describe("montarSaudacao", () => {
    it("muda às 5h, ao meio-dia e às 18h", () => {
        const saudar = (hora: number) => Utils.montarSaudacao(new Date(2026, 0, 1, hora));

        expect([4, 5, 11, 12, 17, 18].map(saudar)).toEqual([
            "Boa noite",
            "Bom dia",
            "Bom dia",
            "Boa tarde",
            "Boa tarde",
            "Boa noite",
        ]);
    });
});
