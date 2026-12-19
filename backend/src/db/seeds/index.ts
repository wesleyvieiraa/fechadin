import { redis } from "../../config/redis";
import { clientePostgres } from "../conexao";
import { semearAdministrador } from "./administrador.seed";
import { semearIa } from "./ia.seed";
import { semearPerfis } from "./perfis.seed";
import { semearFuncionalidades, semearPlanos } from "./planos.seed";

try {
    await semearFuncionalidades();
    await semearPlanos();
    await semearIa();
    await semearPerfis();
    await semearAdministrador();
} catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);

    process.exitCode = 1;
} finally {
    await clientePostgres.end();
    redis.disconnect();
}
