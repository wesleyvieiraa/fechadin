import { env } from "../../config/env";
import { provedorCepFalso } from "./cep.falso";
import { provedorViaCep } from "./viacep.adapter";

/** A consulta é pública e sem chave: só os testes usam o falso. */
export const provedorCep = env.NODE_ENV === "test" ? provedorCepFalso : provedorViaCep;
