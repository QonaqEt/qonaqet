#!/usr/bin/env bash
# Backup-ı BOŞ hədəf store-lara bərpa edir (E20-T03). Mövcud məlumatın üzərinə yazmır və heç nə silmir:
# mongorestore --drop və pg_restore --clean işlədilmir; hədəf boş deyilsə dayanır.
#
#   deploy/backup/restore.sh backups/20261207T020000Z
#   NETWORK=… MONGO_URI=… PGHOST=… S3_ENDPOINT=… deploy/backup/restore.sh <qovluq>
set -euo pipefail

dir=$(cd "${1:?backup qovluğu}" && pwd)
: "${NETWORK:=qonaqet_default}"
: "${MONGO_URI:=mongodb://mongo:27017/?replicaSet=rs0}"
: "${PGHOST:=postgres}" "${PGPORT:=5432}" "${PGDATABASE:=qonaqet}" "${PGUSER:=qonaqet}" "${PGPASSWORD:=qonaqet-dev-only}"
: "${S3_ENDPOINT:=http://rustfs:9000}" "${S3_ACCESS_KEY:=qonaqet}" "${S3_SECRET_KEY:=qonaqet-dev-only}" "${S3_BUCKET:=qonaqet-files}"
MONGO_IMAGE=mongo:8.0.38-noble
PG_IMAGE=postgres:18.6-alpine
AWS_IMAGE=amazon/aws-cli:2.40.3
log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

log "manifest yoxlanır"
(cd "$dir" && sha256sum --quiet -c SHA256SUMS)

mongo_dbs=$(docker run --rm --network "$NETWORK" "$MONGO_IMAGE" mongosh "$MONGO_URI" --quiet --eval \
  'db.adminCommand({ listDatabases: 1, nameOnly: true }).databases.map(d => d.name).filter(n => !["admin","config","local"].includes(n)).join(" ")')
if [[ -n "$mongo_dbs" ]]; then echo "XƏTA: hədəf Mongo boş deyil ($mongo_dbs)" >&2; exit 1; fi
pg_tables=$(docker run --rm --network "$NETWORK" -e PGPASSWORD="$PGPASSWORD" "$PG_IMAGE" \
  psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -tAc "select count(*) from information_schema.tables where table_schema = 'qonaqet'")
if [[ "$pg_tables" != "0" ]]; then echo "XƏTA: hədəf Postgres boş deyil ($pg_tables cədvəl)" >&2; exit 1; fi

started=$(date +%s)
log "mongo ← mongo.archive.gz (oplog replay)"
docker run --rm -i --network "$NETWORK" "$MONGO_IMAGE" \
  mongorestore --uri "$MONGO_URI" --archive --gzip --oplogReplay --quiet < "$dir/mongo.archive.gz"

log "postgres ← postgres.dump"
docker run --rm -i --network "$NETWORK" -e PGPASSWORD="$PGPASSWORD" "$PG_IMAGE" \
  pg_restore -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" --no-owner --exit-on-error < "$dir/postgres.dump"

log "rustfs ← objects/ (bucket versioning açıq qalır)"
docker run --rm --network "$NETWORK" -v "$dir/objects:/objects:ro" \
  -e AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" -e AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" -e AWS_DEFAULT_REGION=us-east-1 -e HOME=/tmp \
  --entrypoint sh "$AWS_IMAGE" -c "
    aws s3api head-bucket --bucket '$S3_BUCKET' --endpoint-url '$S3_ENDPOINT' 2>/dev/null || aws s3api create-bucket --bucket '$S3_BUCKET' --endpoint-url '$S3_ENDPOINT' >/dev/null
    aws s3api put-bucket-versioning --bucket '$S3_BUCKET' --versioning-configuration Status=Enabled --endpoint-url '$S3_ENDPOINT'
    aws s3 sync /objects 's3://$S3_BUCKET' --endpoint-url '$S3_ENDPOINT' --only-show-errors"
log "bərpa bitdi: $(( $(date +%s) - started )) s"
