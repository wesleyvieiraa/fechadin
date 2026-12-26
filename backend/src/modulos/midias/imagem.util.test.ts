import sharp from "sharp";
import { describe, expect, it } from "vitest";

import * as LogoUtil from "../empresas/logo.util";
import * as ImagemUtil from "./imagem.util";

/** Foto com câmera, data e localização no EXIF, como sai de um celular. */
const tirarFoto = () => {
    return sharp({ create: { width: 640, height: 480, channels: 3, background: "#c05020" } })
        .jpeg()
        .withExif({
            IFD0: { Make: "Celular", Model: "Modelo X" },
            IFD3: {
                GPSLatitudeRef: "S",
                GPSLatitude: "25/1 5/1 0/1",
                GPSLongitudeRef: "W",
                GPSLongitude: "50/1 9/1 0/1",
            },
        })
        .toBuffer();
};

describe("fundo transparente", () => {
    const desenhar = (alpha: number) => {
        return sharp({ create: { width: 300, height: 300, channels: 4, background: { r: 200, g: 0, b: 0, alpha } } })
            .png()
            .toBuffer();
    };

    it("guarda uma cópia em PNG só quando a imagem é transparente", async () => {
        const { transparente } = await ImagemUtil.tratar(await desenhar(0.5));

        expect(await sharp(transparente!).metadata()).toMatchObject({ format: "png", hasAlpha: true });
        expect((await ImagemUtil.tratar(await desenhar(1))).transparente).toBeNull();
        expect((await ImagemUtil.tratar(await tirarFoto())).transparente).toBeNull();
    });
});

describe("metadados das imagens", () => {
    it("a foto de teste tem EXIF com localização", async () => {
        const { exif } = await sharp(await tirarFoto()).metadata();

        expect(exif?.toString("latin1")).toContain("Celular");
    });

    it("a foto recebida no WhatsApp perde EXIF e GPS", async () => {
        const { conteudo } = await ImagemUtil.tratar(await tirarFoto());
        const metadados = await sharp(conteudo).metadata();

        expect(metadados.exif).toBeUndefined();
        expect(metadados.xmp).toBeUndefined();
        expect(conteudo.toString("latin1")).not.toContain("Celular");
    });

    it("o logo enviado perde EXIF e GPS", async () => {
        const logo = await LogoUtil.preparar(await tirarFoto());
        const metadados = await sharp(logo).metadata();

        expect(metadados.exif).toBeUndefined();
        expect(logo.toString("latin1")).not.toContain("Celular");
    });
});
