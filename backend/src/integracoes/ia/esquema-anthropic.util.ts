import { asSchema, jsonSchema, type Schema } from "ai";
import type { z } from "zod";

type No = { [chave: string]: unknown };

/** Neles `""` apaga o valor e `null` mantém o atual, então continuam anuláveis. */
const CAMPOS_COM_VAZIO = ["unidade", "observacoes"];

const AVISO_VAZIO = 'Texto vazio ("") no lugar de null.';

const ehObjeto = (valor: unknown): valor is No => {
    return typeof valor === "object" && valor !== null && !Array.isArray(valor);
};

/** O conversor escreve o anulável como `type: ["string", "null"]` ou como `anyOf`, conforme a versão. */
const ehTextoAnulavel = (no: unknown) => {
    if (!ehObjeto(no) || "enum" in no) {
        return false;
    }

    const opcoes = Array.isArray(no.anyOf) ? no.anyOf : [];
    const tipos = Array.isArray(no.type)
        ? no.type
        : opcoes.map((opcao: No) => ("enum" in opcao || "const" in opcao ? "fixo" : opcao.type));

    return tipos.length === 2 && tipos.includes("string") && tipos.includes("null");
};

/** Troca cada texto anulável por texto simples e anota em `campos` o nome da propriedade. */
const trocarTextosAnulaveis = (no: unknown, campos: Set<string>): unknown => {
    if (Array.isArray(no)) {
        return no.map((filho) => trocarTextosAnulaveis(filho, campos));
    }

    if (!ehObjeto(no)) {
        return no;
    }

    return Object.fromEntries(
        Object.entries(no).map(([chave, filho]) => {
            if (ehTextoAnulavel(filho) && !CAMPOS_COM_VAZIO.includes(chave)) {
                campos.add(chave);

                return [chave, { type: "string", description: AVISO_VAZIO }];
            }

            return [chave, trocarTextosAnulaveis(filho, campos)];
        }),
    );
};

const devolverNulos = (valor: unknown, campos: Set<string>): unknown => {
    if (Array.isArray(valor)) {
        return valor.map((filho) => devolverNulos(filho, campos));
    }

    if (!ehObjeto(valor)) {
        return valor;
    }

    return Object.fromEntries(
        Object.entries(valor).map(([chave, filho]) => {
            const vazio = campos.has(chave) && typeof filho === "string" && !filho.trim();

            return [chave, vazio ? null : devolverNulos(filho, campos)];
        }),
    );
};

/**
 * A Anthropic recusa com 400 o schema com mais de 16 campos de tipo múltiplo, e cada `.nullable()` conta um. Os textos
 * anuláveis, menos os de `CAMPOS_COM_VAZIO`, vão como texto simples, em que `""` vale por `null`, e a saída volta
 * a ter `null` antes da validação.
 */
export const adaptar = <Esquema extends z.ZodType>(esquema: Esquema): Schema<z.infer<Esquema>> => {
    const campos = new Set<string>();
    const adaptado = trocarTextosAnulaveis(asSchema(esquema).jsonSchema, campos);

    return jsonSchema<z.infer<Esquema>>(adaptado as Parameters<typeof jsonSchema>[0], {
        validate: (valor) => {
            const resultado = esquema.safeParse(devolverNulos(valor, campos));

            return resultado.success
                ? { success: true, value: resultado.data }
                : { success: false, error: resultado.error };
        },
    });
};
