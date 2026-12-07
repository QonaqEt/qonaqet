#!/usr/bin/env bash
# QONAQET gündəlik backup (E20-T03): MongoDB, PostgreSQL və RustFS bir qovluğa, SHA-256 manifesti ilə.
# Alətlər rəsmi, pinli image-lərdən işləyir (host-a heç nə quraşdırılmır):
#   mongodump  → mongo:8.0.38-noble       (replica set-dən --oplog ilə ardıcıl an)
#   pg_dump    → postgres:18.6-alpine     (custom format, -Fc)
#   s3 sync    → amazon/aws-cli:2.40.3    (bucket-in bütün obyektləri; açarlar dəyişməz, heç nə silinmir)
# Skript heç nəyi silmir: köhnə backup-ların saxlanma müddəti off-site bucket-in lifecycle qaydasıdır (docs/runbooks/restore.md).
#
#   deploy/backup/backup.sh                        # dev compose şəbəkəsi, ./backups/<UTC vaxt>/
#   BACKUP_ROOT=/srv/backups OFFSITE_S3_URI=s3://qonaqet-backups deploy/backup/backup.sh
set -euo pipefail

: "${NETWORK:=qonaqet_default}"
: "${BACKUP_ROOT:=$PWD/backups}"
: "${MONGO_URI:=mongodb://mongo:27017/?replicaSet=rs0}"
: "${PGHOST:=postgres}" "${PGPORT:=5432}" "${PGDATABASE:=qonaqet}" "${PGUSER:=qonaqet}" "${PGPASSWORD:=qonaqet-dev-only}"
: "${S3_ENDPOINT:=http://rustfs:9000}" "${S3_ACCESS_KEY:=qonaqet}" "${S3_SECRET_KEY:=qonaqet-dev-only}" "${S3_BUCKET:=qonaqet-files}"
MONGO_IMAGE=mongo:8.0.38-noble
PG_IMAGE=postgres:18.6-alpine
AWS_IMAGE=amazon/aws-cli:2.40.3

stamp=$(date -u +%Y%m%dT%H%M%SZ)
dir="$BACKUP_ROOT/$stamp"
mkdir -p "$dir/objects"
log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

# Monitorinq (E20-T05): Worker $BACKUP_ROOT/status-u oxuyur (backup_failed / backup_stale xəbərdarlıqları).
status_dir="$BACKUP_ROOT/status"
mkdir -p "$status_dir"
write_status() { # $1 = last-success | last-failure
  printf '{ "at": "%s", "backup": "%s" }\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$stamp" > "$status_dir/.$1.tmp"
  mv -f "$status_dir/.$1.tmp" "$status_dir/$1.json"
}
trap 'write_status last-failure' ERR
started=$(date +%s)

log "mongo → mongo.archive.gz"
docker run --rm --network "$NETWORK" "$MONGO_IMAGE" \
  mongodump --uri "$MONGO_URI" --oplog --archive --gzip --quiet > "$dir/mongo.archive.gz"

log "postgres → postgres.dump"
docker run --rm --network "$NETWORK" -e PGPASSWORD="$PGPASSWORD" "$PG_IMAGE" \
  pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -Fc --no-owner > "$dir/postgres.dump"

log "rustfs s3://$S3_BUCKET → objects/"
docker run --rm --network "$NETWORK" -u "$(id -u):$(id -g)" -v "$dir/objects:/objects" \
  -e AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" -e AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" -e AWS_DEFAULT_REGION=us-east-1 -e HOME=/tmp \
  "$AWS_IMAGE" s3 sync "s3://$S3_BUCKET" /objects --endpoint-url "$S3_ENDPOINT" --only-show-errors

(cd "$dir" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
cat > "$dir/backup.json" <<JSON
{ "createdAt": "$stamp", "seconds": $(( $(date +%s) - started )), "mongoBytes": $(stat -c %s "$dir/mongo.archive.gz"),
  "postgresBytes": $(stat -c %s "$dir/postgres.dump"), "objects": $(find "$dir/objects" -type f | wc -l) }
JSON
log "hazırdır: $dir ($(du -sh "$dir" | cut -f1))"

# Off-site nüsxə (tövsiyə olunur): başqa provayderdə versioning-li bucket. Yalnız əlavə edir, silmir.
if [[ -n "${OFFSITE_S3_URI:-}" ]]; then
  log "off-site → $OFFSITE_S3_URI/$stamp"
  docker run --rm -v "$dir:/backup:ro" \
    -e AWS_ACCESS_KEY_ID="${OFFSITE_ACCESS_KEY:?}" -e AWS_SECRET_ACCESS_KEY="${OFFSITE_SECRET_KEY:?}" \
    -e AWS_DEFAULT_REGION="${OFFSITE_REGION:-eu-central-1}" -e HOME=/tmp \
    "$AWS_IMAGE" s3 sync /backup "$OFFSITE_S3_URI/$stamp" ${OFFSITE_ENDPOINT:+--endpoint-url "$OFFSITE_ENDPOINT"} --only-show-errors
fi
write_status last-success
echo "$dir"
