#!/usr/bin/env bash
# Bərpa məşqi (E20-T03): işləyən stack-in backup-ını alır, ayrıca təmiz Mongo/Postgres/RustFS-ə bərpa edir və
# mənbə ilə müqayisə edir: Mongo kolleksiya sayları, Postgres cədvəl sətir sayları və ledger balansları, obyekt
# açarları/ölçüləri/SHA-256-ları. Nəticə və vaxtlar $REPORT faylına (JSON) yazılır.
#
#   deploy/backup/drill.sh                 # dev compose stack-i (qonaqet_default şəbəkəsi)
#
# Məşq konteynerləri `qonaqet-drill-*` adlıdır və ayrıca şəbəkədədir; sonda dayandırılır (müvəqqəti infrastruktur,
# biznes məlumatı deyil). Backup qovluğu saxlanılır.
set -euo pipefail
cd "$(dirname "$0")/../.."

: "${NETWORK:=qonaqet_default}"
: "${REPORT:=deploy/backup/drill-report.json}"
DRILL_NET=qonaqet-drill
MONGO_IMAGE=mongo:8.0.38-noble
PG_IMAGE=postgres:18.6-alpine
RUSTFS_IMAGE=rustfs/rustfs:1.0.5
AWS_IMAGE=amazon/aws-cli:2.40.3
log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }
cleanup() { docker stop qonaqet-drill-mongo qonaqet-drill-postgres qonaqet-drill-rustfs >/dev/null 2>&1 || true; docker network rm "$DRILL_NET" >/dev/null 2>&1 || true; }
trap cleanup EXIT

mongo_counts() { # $1 şəbəkə, $2 uri
  docker run --rm --network "$1" "$MONGO_IMAGE" mongosh "$2" --quiet --eval '
    const out = {};
    db.adminCommand({ listDatabases: 1, nameOnly: true }).databases.map(d => d.name).filter(n => !["admin","config","local"].includes(n)).sort()
      .forEach(n => { const d = db.getSiblingDB(n); d.getCollectionNames().sort().forEach(c => { out[`${n}.${c}`] = d.getCollection(c).countDocuments({}); }); });
    print(JSON.stringify(out));'
}
pg_counts() { # $1 şəbəkə, $2 host
  docker run --rm --network "$1" -e PGPASSWORD=qonaqet-dev-only "$PG_IMAGE" psql -h "$2" -U qonaqet -d qonaqet -tA -c "
    select json_object_agg(t, n) from (
      select table_name as t, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from qonaqet.%I', table_name), false, true, '')))[1]::text::bigint as n
      from information_schema.tables where table_schema = 'qonaqet' and table_type = 'BASE TABLE' order by 1) x" \
    -c "select coalesce(json_object_agg(account_type || ':' || account_id, s), '{}') from (select account_type, account_id, sum(amount) s from qonaqet.ledger_entries group by 1, 2) b"
}
object_list() { # $1 şəbəkə, $2 endpoint
  docker run --rm --network "$1" -e AWS_ACCESS_KEY_ID=qonaqet -e AWS_SECRET_ACCESS_KEY=qonaqet-dev-only -e AWS_DEFAULT_REGION=us-east-1 \
    "$AWS_IMAGE" s3api list-objects-v2 --bucket qonaqet-files --endpoint-url "$2" --query 'Contents[].[Key,Size,ETag]' --output json
}

log "1/5 məşq obyektləri (dev bucket-ə, drill/ prefiksi)"
docker run --rm --network "$NETWORK" -e AWS_ACCESS_KEY_ID=qonaqet -e AWS_SECRET_ACCESS_KEY=qonaqet-dev-only -e AWS_DEFAULT_REGION=us-east-1 \
  --entrypoint sh "$AWS_IMAGE" -c 'for i in 1 2 3 4 5; do head -c $((i * 200000)) /dev/urandom > /tmp/f$i; aws s3 cp /tmp/f$i s3://qonaqet-files/drill/$(date +%s)-$i.bin --endpoint-url http://rustfs:9000 --only-show-errors; done'

log "2/5 mənbənin vəziyyəti və backup"
src_mongo=$(mongo_counts "$NETWORK" "mongodb://mongo:27017/?replicaSet=rs0")
src_pg=$(pg_counts "$NETWORK" postgres)
src_objects=$(object_list "$NETWORK" http://rustfs:9000)
t0=$(date +%s)
backup_dir=$(BACKUP_ROOT="$PWD/backups" deploy/backup/backup.sh | tail -1)
backup_seconds=$(( $(date +%s) - t0 ))

log "3/5 təmiz hədəf: ayrıca şəbəkədə Mongo (rs0), Postgres, RustFS"
cleanup
docker network create "$DRILL_NET" >/dev/null
docker run -d --rm --name qonaqet-drill-mongo --network "$DRILL_NET" --network-alias mongo "$MONGO_IMAGE" mongod --replSet rs0 --bind_ip_all >/dev/null
docker run -d --rm --name qonaqet-drill-postgres --network "$DRILL_NET" --network-alias postgres \
  -e POSTGRES_USER=qonaqet -e POSTGRES_PASSWORD=qonaqet-dev-only -e POSTGRES_DB=qonaqet "$PG_IMAGE" >/dev/null
docker run -d --rm --name qonaqet-drill-rustfs --network "$DRILL_NET" --network-alias rustfs \
  -e RUSTFS_ACCESS_KEY=qonaqet -e RUSTFS_SECRET_KEY=qonaqet-dev-only "$RUSTFS_IMAGE" >/dev/null
until docker exec qonaqet-drill-mongo mongosh --quiet --eval 'try { rs.status().ok } catch (e) { rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "mongo:27017" }] }); 0 }' 2>/dev/null | grep -q 1; do sleep 1; done
until docker exec qonaqet-drill-mongo mongosh --quiet --eval 'db.hello().isWritablePrimary' 2>/dev/null | grep -q true; do sleep 1; done
until docker exec qonaqet-drill-postgres pg_isready -U qonaqet >/dev/null 2>&1; do sleep 1; done
until docker exec qonaqet-drill-rustfs curl -fsS http://127.0.0.1:9000/health >/dev/null 2>&1; do sleep 1; done

log "4/5 bərpa"
t0=$(date +%s)
NETWORK="$DRILL_NET" deploy/backup/restore.sh "$backup_dir"
restore_seconds=$(( $(date +%s) - t0 ))

log "5/5 müqayisə"
dst_mongo=$(mongo_counts "$DRILL_NET" "mongodb://mongo:27017/?replicaSet=rs0")
dst_pg=$(pg_counts "$DRILL_NET" postgres)
dst_objects=$(object_list "$DRILL_NET" http://rustfs:9000)
# Bərpa olunmuş obyektlərin məzmunu: backup-dakı SHA256SUMS ilə yoxlanır.
restored_sha=$(docker run --rm --network "$DRILL_NET" -e AWS_ACCESS_KEY_ID=qonaqet -e AWS_SECRET_ACCESS_KEY=qonaqet-dev-only -e AWS_DEFAULT_REGION=us-east-1 \
  --entrypoint sh "$AWS_IMAGE" -c 'mkdir -p /tmp/o && aws s3 sync s3://qonaqet-files /tmp/o --endpoint-url http://rustfs:9000 --only-show-errors && cd /tmp/o && find . -type f | sort | xargs sha256sum')
backup_sha=$(cd "$backup_dir/objects" && find . -type f | sort | xargs -r sha256sum)

work=$(mktemp -d)
printf '%s' "$src_mongo" > "$work/src_mongo"; printf '%s' "$dst_mongo" > "$work/dst_mongo"
printf '%s' "$src_pg" > "$work/src_pg"; printf '%s' "$dst_pg" > "$work/dst_pg"
printf '%s' "$src_objects" > "$work/src_objects"; printf '%s' "$dst_objects" > "$work/dst_objects"
printf '%s' "$restored_sha" > "$work/restored_sha"; printf '%s' "$backup_sha" > "$work/backup_sha"
python3 - "$REPORT" "$work" "$(basename "$backup_dir")" "$backup_seconds" "$restore_seconds" <<'PY'
import json, pathlib, sys
report_path, work, backup_dir, backup_s, restore_s = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
read = lambda name: (work / name).read_text()
objects = lambda name: json.loads(read(name) or "[]") or []
src_mongo, dst_mongo = json.loads(read("src_mongo")), json.loads(read("dst_mongo"))
src_pg, dst_pg = read("src_pg").splitlines(), read("dst_pg").splitlines()
src_obj, dst_obj = objects("src_objects"), objects("dst_objects")
checks = {
    "mongoCollectionsEqual": src_mongo == dst_mongo,
    "postgresRowCountsEqual": json.loads(src_pg[0]) == json.loads(dst_pg[0]),
    "ledgerBalancesEqual": json.loads(src_pg[1]) == json.loads(dst_pg[1]),
    "objectKeysAndSizesEqual": sorted((k, s) for k, s, _ in src_obj) == sorted((k, s) for k, s, _ in dst_obj),
    "objectContentEqual": read("restored_sha").strip() == read("backup_sha").strip(),
}
report = {
    "backupDir": backup_dir, "backupSeconds": backup_s, "restoreSeconds": restore_s,
    "mongoDocuments": sum(src_mongo.values()), "mongoCollections": len(src_mongo),
    "postgresRows": sum(json.loads(src_pg[0]).values()), "postgresTables": len(json.loads(src_pg[0])),
    "ledgerAccounts": len(json.loads(src_pg[1])), "objects": len(src_obj),
    "checks": checks, "ok": all(checks.values()),
}
pathlib.Path(report_path).write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
sys.exit(0 if report["ok"] else 1)
PY
