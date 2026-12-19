import { env } from "../../config/env";
import type { ProvedorArmazenamento } from "./armazenamento";
import { provedorFalso } from "./armazenamento.falso";
import { provedorLocal } from "./local.adapter";
import { criarProvedorS3 } from "./s3.adapter";

const criarProvedor = (): ProvedorArmazenamento => {
    if (env.NODE_ENV === "test") {
        return provedorFalso;
    }

    return env.ARMAZENAMENTO_PROVEDOR === "s3"
        ? criarProvedorS3({ bucket: env.S3_BUCKET, regiao: env.AWS_REGION })
        : provedorLocal;
};

export const provedorArmazenamento = criarProvedor();
