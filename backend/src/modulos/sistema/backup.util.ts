import { extrairDiaBrasilia } from "@fechadin/shared";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { logger } from "../../config/logger";
import * as ArmazenamentoUtil from "../../integracoes/armazenamento/armazenamento.util";
import * as PgDumpUtil from "./pg-dump.util";

export const ROTULO_DIARIO = "diario";

/** Rótulos aceitos na linha de comando (`backup.sh` e deploy). */
export const ROTULOS_AVULSOS = ["manual", "deploy"] as const;

type RotuloBackup = typeof ROTULO_DIARIO | (typeof ROTULOS_AVULSOS)[number];

export type ResultadoBackup = { chave: string; tamanho_bytes: number | null; repetido: boolean };

/**
 * Nome do arquivo no prefixo de backups. O diário usa o dia de Brasília, então repetir no mesmo dia cai no mesmo
 * nome; os avulsos usam data e hora UTC, um arquivo por execução.
 */
export const montarNome = (rotulo: RotuloBackup, agora: Date): string => {
    if (rotulo === ROTULO_DIARIO) {
        return `fechadin-${extrairDiaBrasilia(agora).replaceAll("-", "")}-${ROTULO_DIARIO}.dump`;
    }

    const momento = agora
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");

    return `fechadin-${momento}-${rotulo}.dump`;
};

/**
 * Roda o `pg_dump` num arquivo temporário e envia para o prefixo de backups pelo `ArmazenamentoUtil`; o arquivo
 * temporário é apagado mesmo na falha. O diário não faz nada quando o backup do dia já está guardado.
 */
export const gerar = async (rotulo: RotuloBackup, agora = new Date()): Promise<ResultadoBackup> => {
    const nome = montarNome(rotulo, agora);
    const chave = `${ArmazenamentoUtil.PREFIXO_BACKUPS}${nome}`;

    if (rotulo === ROTULO_DIARIO && (await ArmazenamentoUtil.listarBackups()).includes(chave)) {
        logger.info({ chave }, "backup do dia já existe");

        return { chave, tamanho_bytes: null, repetido: true };
    }

    const pasta = await mkdtemp(join(tmpdir(), "fechadin-backup-"));
    const caminho = join(pasta, nome);

    try {
        await PgDumpUtil.exportar(caminho);

        const { size } = await stat(caminho);

        await ArmazenamentoUtil.enviarBackup(nome, caminho);

        logger.info({ chave, tamanho_bytes: size }, "backup do banco enviado");

        return { chave, tamanho_bytes: size, repetido: false };
    } finally {
        await rm(pasta, { recursive: true, force: true });
    }
};
