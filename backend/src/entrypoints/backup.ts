import { logger } from "../config/logger";
import * as BackupUtil from "../modulos/sistema/backup.util";

/**
 * Backup avulso do banco pela linha de comando, com o mesmo código do job diário: `node dist/backup.js deploy`.
 * Usado pelo `infra/scripts/backup.sh`, que o deploy chama antes das migrations.
 */
const rotulo = process.argv[2] ?? "manual";

if (!BackupUtil.ROTULOS_AVULSOS.includes(rotulo as (typeof BackupUtil.ROTULOS_AVULSOS)[number])) {
    logger.error({ rotulo }, `rótulo inválido; use ${BackupUtil.ROTULOS_AVULSOS.join(" ou ")}`);
    process.exit(1);
}

try {
    const { chave } = await BackupUtil.gerar(rotulo as (typeof BackupUtil.ROTULOS_AVULSOS)[number]);

    logger.info({ chave }, "backup avulso concluído");
    process.exit(0);
} catch (erro) {
    logger.error({ erro: (erro as Error).message }, "backup avulso falhou");
    process.exit(1);
}
