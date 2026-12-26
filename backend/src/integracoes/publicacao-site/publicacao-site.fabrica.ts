import { env } from "../../config/env";
import { provedorGithub } from "./github.adapter";
import { provedorPublicacaoFalso } from "./publicacao-site.falso";

/** Fora dos testes, sem as variáveis `GITHUB_*` o adapter responde que não está configurado. */
export const provedorPublicacaoSite = env.NODE_ENV === "test" ? provedorPublicacaoFalso : provedorGithub;
