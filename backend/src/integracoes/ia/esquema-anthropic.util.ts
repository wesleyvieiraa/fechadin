import { asSchema, jsonSchema, type Schema } from "ai";
import type { z } from "zod";

type No = { [chave: string]: unknown };

/** Neles `""` apaga o valor e `null` mantém o atual, então continuam anuláveis. */
const CAMPOS_COM_VAZIO = ["unidade", "observacoes"];

const AVISO_VAZIO = 'Texto vazio ("") no lugar de null.';

const AVISO_FORMAS = 'Preencha os campos da operação em "tipo"; nos outros, use null, "", 0 ou lista vazia.';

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

const lerTipos = ({ tipo }: No): unknown[] => {
    return ehObjeto(tipo) ? (Array.isArray(tipo.enum) ? tipo.enum : [tipo.const]) : [];
};

/**
 * Junta numa forma só a união de objetos separados por `tipo`, com os campos de todos; `null` quando o nó não é uma.
 * Cada forma pesa na gramática, e a Anthropic recusa com 400 a que fica grande demais. Os campos que sobram para o
 * `tipo` escolhido são descartados na validação.
 */
const juntarFormas = ({ anyOf, ...no }: No): No | null => {
    const formas = Array.isArray(anyOf) ? anyOf.filter(ehObjeto) : [];
    const propriedades = formas.map((forma) => (ehObjeto(forma.properties) ? forma.properties : {}));

    if (propriedades.length < 2 || !propriedades.every((campos) => ehObjeto(campos.tipo))) {
        return null;
    }

    const campos = Object.assign({}, ...propriedades) as No;

    return {
        ...no,
        type: "object",
        description: AVISO_FORMAS,
        properties: { ...campos, tipo: { type: "string", enum: propriedades.flatMap(lerTipos) } },
        required: ["tipo", ...Object.keys(campos).filter((campo) => campo !== "tipo")],
        additionalProperties: false,
    };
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
        Object.entries(juntarFormas(no) ?? no).map(([chave, filho]) => {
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
 * a ter `null` antes da validação. As uniões de objetos viram uma forma só (`juntarFormas`).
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
