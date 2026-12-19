import * as BackupUtil from "./backup.util";

export const JOB_BACKUP_BANCO = "banco.backup";

export const processarBackupBanco = async () => {
    await BackupUtil.gerar(BackupUtil.ROTULO_DIARIO);
};
