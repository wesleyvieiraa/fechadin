import { describe, expect, it } from "vitest";

import { identificarFormaManual } from "./instalacao";

const SAFARI_MAC =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const SAFARI_IPHONE =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const CHROME_MAC =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const FIREFOX_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0";

describe("identificarFormaManual", () => {
    it("reconhece iPhone, iPad e Safari do Mac", () => {
        expect(identificarFormaManual(SAFARI_IPHONE, 5)).toBe("ios");
        expect(identificarFormaManual(SAFARI_MAC, 5)).toBe("ios");
        expect(identificarFormaManual(SAFARI_MAC, 0)).toBe("safari_mac");
    });

    it("não dá instruções aos demais navegadores", () => {
        expect(identificarFormaManual(CHROME_MAC, 0)).toBeNull();
        expect(identificarFormaManual(FIREFOX_WINDOWS, 0)).toBeNull();
    });
});
