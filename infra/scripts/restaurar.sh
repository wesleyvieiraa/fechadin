#!/usr/bin/env bash
# Restaura um backup de s3://$S3_BUCKET/backups/ no banco de produção, substituindo o conteúdo atual.
# Uso: infra/scripts/restaurar.sh backups/fechadin-20260101T030000Z-deploy.dump
# Restaura num banco novo e só então troca os nomes: se a restauração falhar, o banco atual não é tocado.
# O anterior fica em fechadin_anterior. api e worker param apenas durante a troca.
set -euo pipefail

pastaInfra="$(cd "$(dirname "$0")/.." && pwd)"
chave="${1:?informe a chave do backup, ex.: backups/fechadin-20260101T030000Z-deploy.dump}"
bucket="$(grep -E '^S3_BUCKET=' "$pastaInfra/.env" | cut -d= -f2- | tr -d '"'"'"'')"
compose=(docker compose -f "$pastaInfra/docker-compose.prod.yml")

read -r -p "Substituir o banco de produção por s3://$bucket/$chave? Digite RESTAURAR: " confirmacao
[ "$confirmacao" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

# Guarda o estado atual antes de sobrescrever, para desfazer a restauração se for preciso.
bash "$pastaInfra/scripts/backup.sh" manual

# Comandos sobre os bancos rodam conectados ao banco `postgres`.
executarSql() {
    "${compose[@]}" exec -T postgres psql -U fechadin -d postgres -X -q -v ON_ERROR_STOP=1 -c "$1" < /dev/null
}

executarSql "drop database if exists fechadin_restauracao with (force)"
executarSql "create database fechadin_restauracao"

aws s3 cp "s3://$bucket/$chave" - --only-show-errors \
    | "${compose[@]}" exec -T postgres \
        pg_restore -U fechadin -d fechadin_restauracao --no-owner --exit-on-error --single-transaction

"${compose[@]}" stop api worker
trap '"${compose[@]}" up -d api worker' EXIT

executarSql "drop database if exists fechadin_anterior with (force)"
executarSql "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'fechadin'" > /dev/null
executarSql "alter database fechadin rename to fechadin_anterior"
executarSql "alter database fechadin_restauracao rename to fechadin"

echo "Restaurado de s3://$bucket/$chave"
echo "O banco anterior ficou em fechadin_anterior. Depois de conferir, apague:"
echo "  docker compose -f $pastaInfra/docker-compose.prod.yml exec postgres dropdb -U fechadin fechadin_anterior"
