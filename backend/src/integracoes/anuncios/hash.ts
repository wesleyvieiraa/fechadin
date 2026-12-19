import { createHash } from "node:crypto";

/** SHA-256 em hexadecimal do texto já normalizado, como Meta e Google pedem para e-mail e telefone. */
export const gerarHash = (texto: string) => createHash("sha256").update(texto.trim().toLowerCase()).digest("hex");
