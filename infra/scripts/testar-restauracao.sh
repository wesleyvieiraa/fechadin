#!/usr/bin/env bash
# Teste de restauração: restaura um backup num Postgres 16 descartável (container novo, sem volume) e mostra as
# linhas de cada tabela. Não toca no banco de produção. Precisa só de Docker e, para backup do S3, do AWS CLI
# com acesso ao bucket.
# Uso:
#   infra/scripts/testar-restauracao.sh backups/fechadin-20261218-diario.dump   (chave no S3; bucket em S3_BUCKET
#                                                                              ou no infra/.env)
#   infra/scripts/testar-restauracao.sh caminho/local/fechadin-20261218-diario.dump
#   MANTER=1 ...  deixa o container no ar no fim (porta 5499), para conferir à mão
set -euo pipefail

pastaScripts="$(cd "$(dirname "$0")" && pwd)"
origem="${1:?informe a chave do backup no S3 (backups/...) ou o caminho de um arquivo .dump}"
imagem="${IMAGEM_POSTGRES:-pgvector/pgvector:pg16}"
container="fechadin-teste-restauracao"
pastaTemporaria="$(mktemp -d)"

limpar() {
    rm -rf "$pastaTemporaria"
    if [ "${MANTER:-0}" != "1" ]; then
        docker rm -f "$container" > /dev/null 2>&1 || true
    fi
}
trap limpar EXIT

if [ -f "$origem" ]; then
    arquivo="$origem"
else
    bucket="${S3_BUCKET:-}"
    if [ -z "$bucket" ] && [ -f "$pastaScripts/../.env" ]; then
        bucket="$(grep -E '^S3_BUCKET=' "$pastaScripts/../.env" | cut -d= -f2- | tr -d '"'"'"'')"
    fi
    [ -n "$bucket" ] || { echo "Defina S3_BUCKET ou informe um arquivo local." >&2; exit 1; }

    arquivo="$pastaTemporaria/backup.dump"
    echo "Baixando s3://$bucket/$origem"
    aws s3 cp "s3://$bucket/$origem" "$arquivo" --only-show-errors
fi

echo "Subindo Postgres vazio ($imagem)"
docker rm -f "$container" > /dev/null 2>&1 || true
docker run -d --name "$container" -p 127.0.0.1:5499:5432 \
    -e POSTGRES_DB=fechadin -e POSTGRES_USER=fechadin -e POSTGRES_PASSWORD=fechadin \
    "$imagem" > /dev/null

for _ in $(seq 1 60); do
        # O entrypoint reinicia o servidor depois do initdb: espera a conexão pela rede, não só pelo socket.
    if docker exec "$container" pg_isready -h 127.0.0.1 -U fechadin -d fechadin > /dev/null 2>&1; then
        break
    fi
    sleep 1
done

echo "Restaurando"
inicio=$(date +%s)
# Arquivo e SQL vão pela entrada padrão, sem docker cp (que se perde nos caminhos do Git Bash no Windows).
docker exec -i "$container" pg_restore -h 127.0.0.1 -U fechadin -d fechadin --no-owner --exit-on-error \
    --single-transaction < "$arquivo"
echo "Restaurado em $(( $(date +%s) - inicio )) s"

echo
echo "Linhas por tabela (esquema.tabela linhas):"
docker exec -i "$container" psql -h 127.0.0.1 -U fechadin -d fechadin -X -A -F ' ' -t < "$pastaScripts/contar-linhas.sql"

if [ "${MANTER:-0}" = "1" ]; then
    echo
    echo "Container $container no ar: postgres://fechadin:fechadin@localhost:5499/fechadin (docker rm -f $container)"
fi
