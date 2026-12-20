#!/usr/bin/env bash
# Backup avulso do banco de produção, com o mesmo código do job diário `banco.backup`: pg_dump em formato custom
# (comprimido) enviado pelo ArmazenamentoUtil para s3://$S3_BUCKET/backups/, que o lifecycle apaga em 14 dias.
# Roda num container descartável da imagem do worker (que tem o pg_dump 16 e a credencial da IAM Role).
# Uso (no servidor, de qualquer pasta): infra/scripts/backup.sh [manual|deploy]
set -euo pipefail

pastaInfra="$(cd "$(dirname "$0")/.." && pwd)"
rotulo="${1:-manual}"

docker compose -f "$pastaInfra/docker-compose.prod.yml" run --rm --no-deps -T worker \
    node --enable-source-maps dist/backup.js "$rotulo" < /dev/null
