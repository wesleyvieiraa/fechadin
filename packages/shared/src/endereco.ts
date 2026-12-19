import { extrairDigitos } from "./telefone";
import type { DadosEmpresa } from "./tipos/dados-empresa";

/** Máscara progressiva do CEP: "84010000" → "84010-000". */
export const aplicarMascaraCep = (texto: string): string => {
    return extrairDigitos(texto)
        .slice(0, 8)
        .replace(/^(\d{5})(\d)/, "$1-$2");
};

/** "Rua das Flores, 100, fundos - Centro, Ponta Grossa/PR, CEP 84010-000", só com as partes preenchidas. */
export const montarEndereco = (
    empresa: Pick<DadosEmpresa, "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "cep"> & {
        uf: string | null;
    },
): string | null => {
    const rua = empresa.logradouro
        ? [empresa.logradouro, empresa.numero, empresa.complemento].filter(Boolean).join(", ")
        : null;
    const local = [rua, empresa.bairro].filter(Boolean).join(" - ");
    const cidade = [empresa.cidade, empresa.uf].filter(Boolean).join("/");
    const cep = empresa.cep ? `CEP ${aplicarMascaraCep(empresa.cep)}` : null;

    return [local, cidade, cep].filter(Boolean).join(", ") || null;
};
