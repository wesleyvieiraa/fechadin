#!/usr/bin/env bash
# Restaura um backup de s3://$S3_BUCKET/backups/ no banco de produção, substituindo o conteúdo atual.
# Uso: infra/scripts/restaurar.sh backups/fechadin-20260101T030000Z-deploy.dump
# Para api e worker durante a restauração e sobe os dois no fim.
set -euo pipefail

pastaInfra="$(cd "$(dirname "$0")/.." && pwd)"
chave="${1:?informe a chave do backup, ex.: backups/fechadin-20260101T030000Z-deploy.dump}"
bucket="$(grep -E '^S3_BUCKET=' "$pastaInfra/.env" | cut -d= -f2- | tr -d '"'"'"'')"
compose=(docker compose -f "$pastaInfra/docker-compose.prod.yml")

read -r -p "Substituir o banco de produção por s3://$bucket/$chave? Digite RESTAURAR: " confirmacao
[ "$confirmacao" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

# Guarda o estado atual antes de sobrescrever, para desfazer a restauração se for preciso.
bash "$pastaInfra/scripts/backup.sh" manual

"${compose[@]}" stop api worker

aws s3 cp "s3://$bucket/$chave" - --only-show-errors \
    | "${compose[@]}" exec -T postgres \
        pg_restore -U fechadin -d fechadin --clean --if-exists --no-owner --single-transaction

"${compose[@]}" up -d api worker

echo "Restaurado de s3://$bucket/$chave"
