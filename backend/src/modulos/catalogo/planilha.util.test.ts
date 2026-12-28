import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import * as PlanilhaUtil from "./planilha.util";

type FolhaTeste = { nome: string; xml: string; estado?: string };

/** XLSX mínimo com as folhas pedidas e os textos compartilhados. */
const montarXlsx = (folhas: FolhaTeste[], textos: string[] = []): Buffer => {
    const arquivos = Object.fromEntries(folhas.map(({ xml }, i) => [`xl/worksheets/sheet${i + 1}.xml`, strToU8(xml)]));
    const abas = folhas.map(({ nome, estado }, i) => {
        return `<sheet name="${nome}" sheetId="${i + 1}" ${estado ? `state="${estado}"` : ""} r:id="rId${i + 1}"/>`;
    });
    const relacoes = folhas.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`);

    return Buffer.from(
        zipSync({
            "xl/workbook.xml": strToU8(`<workbook><sheets>${abas.join("")}</sheets></workbook>`),
            "xl/_rels/workbook.xml.rels": strToU8(`<Relationships>${relacoes.join("")}</Relationships>`),
            "xl/sharedStrings.xml": strToU8(`<sst>${textos.map((texto) => `<si>${texto}</si>`).join("")}</sst>`),
            ...arquivos,
        }),
    );
};

describe("lerXlsx", () => {
    it("lê textos, números, fórmulas, buracos e entidades", () => {
        const xml = `<worksheet><cols><col min="1"/></cols><sheetData>
            <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
            <row r="3"><c r="A3" t="inlineStr"><is><t>Rodap&#233; &amp; piso</t></is></c><c r="B3"/><c r="C3" s="2"><f>A1*2</f><v>45.900000000000006</v></c></row>
            <row r="4"><c r="A4" t="str"><v>Massa</v></c><c r="C4" t="e"><v>#REF!</v></c></row>
            <row r="5"><c r="A5"/></row>
        </sheetData></worksheet>`;

        expect(
            PlanilhaUtil.lerXlsx(
                montarXlsx([{ nome: "Preços", xml }], ["<r><t>Ser</t></r><r><t>viço</t></r>", "<t>Valor</t>"]),
            ),
        ).toEqual([
            {
                nome: "Preços",
                linhas: [
                    ["Serviço", "", "Valor"],
                    ["Rodapé & piso", "", "45,9"],
                    ["Massa", "", ""],
                ],
            },
        ]);
    });

    it("repete o nome mesclado na vertical, aceita prefixo nas marcas e pula aba oculta", () => {
        const xml = `<x:worksheet><x:sheetData>
            <x:row r="1"><x:c r="A1" t="inlineStr"><x:is><x:t>Porta</x:t></x:is></x:c><x:c r="B1"><x:v>70</x:v></x:c></x:row>
            <x:row r="2"><x:c r="A2"/><x:c r="B2"><x:v>80</x:v></x:c></x:row>
        </x:sheetData><x:mergeCells count="1"><x:mergeCell ref="A1:A2"/></x:mergeCells></x:worksheet>`;
        const abas = PlanilhaUtil.lerXlsx(
            montarXlsx([
                { nome: "Oculta", xml, estado: "hidden" },
                { nome: "Portas", xml },
            ]),
        );

        expect(abas).toEqual([
            {
                nome: "Portas",
                linhas: [
                    ["Porta", "70"],
                    ["Porta", "80"],
                ],
            },
        ]);
    });

    it("recusa o que não é planilha e a que tem linhas demais", () => {
        const linhas = Array.from({ length: 5001 }, (_, i) => `<row r="${i + 1}"><c><v>1</v></c></row>`).join("");

        expect(() => PlanilhaUtil.lerXlsx(Buffer.from("PK\u0003\u0004quebrado"))).toThrow(/Não consegui abrir/);
        expect(() => PlanilhaUtil.lerXlsx(Buffer.from(zipSync({ "word/document.xml": strToU8("<a/>") })))).toThrow(
            /Não consegui abrir/,
        );
        expect(() =>
            PlanilhaUtil.lerXlsx(montarXlsx([{ nome: "A", xml: `<sheetData>${linhas}</sheetData>` }])),
        ).toThrow(/grande demais/);
    });
});

describe("lerCsv", () => {
    it.each([
        ["ponto e vírgula em Windows-1252", Buffer.from('Serviço;Valor\r\n"Massa; fina";18,50\r\n', "latin1")],
        ["vírgula em UTF-8", Buffer.from('\ufeffServiço,Valor\n"Massa; fina","18,50"\n')],
        ["tabulação em UTF-16", Buffer.from("\ufeffServiço\tValor\nMassa; fina\t18,50", "utf16le")],
    ])("%s", (_, conteudo) => {
        expect(PlanilhaUtil.lerCsv(conteudo)[0]!.linhas).toEqual([
            ["Serviço", "Valor"],
            ["Massa; fina", "18,50"],
        ]);
    });
});
