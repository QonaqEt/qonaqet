#!/usr/bin/env bash
# Prod compose-un infrastruktur smoke testi (E20-T06): təsadüfi, birdəfəlik sirrlərlə müvəqqəti layihə qaldırır və
# yoxlayır ki, Mongo auth + keyFile ilə replica set olur, tətbiq istifadəçisi yalnız öz bazasındadır, Valkey parolsuz
# cavab vermir, bucket versioning-i açılır və heç bir infrastruktur portu host-a açılmır. App image-ləri lazım deyil.
#
#   deploy/tests/smoke-prod.sh        # keyfile sahibini dəyişmək üçün sudo (Mongo konteynerinin istifadəçisi 999)
set -euo pipefail

cd "$(dirname "$0")/.."
project=qonaqet-prodsmoke
config=$(mktemp -d)
export QONAQET_SUBNET=10.239.0.0/24 QONAQET_CONFIG_DIR=$config QONAQET_ENVIRONMENT=Staging QONAQET_VERSION=smoke BACKUP_ROOT=$config/backups
dc() { docker compose -p "$project" -f docker-compose.prod.yml "$@"; }

finish() {
  code=$?
  if [ "$code" -ne 0 ]; then
    dc ps -a || true
    dc logs --tail 40 mongo valkey rustfs-init || true
  fi
  # Yalnız bu testin öz müvəqqəti layihəsi (qonaqet-prodsmoke) dayandırılır.
  dc down --volumes --remove-orphans >/dev/null 2>&1 || true
  exit "$code"
}
trap finish EXIT
fail() { echo "XƏTA: $*" >&2; exit 1; }
secret() { openssl rand -base64 48 | tr -d '/+=' | cut -c1-40; }

mongo_app=$(secret)
valkey=$(secret)
cat > "$config/infra.env" <<ENV
MONGO_INITDB_ROOT_USERNAME=root
MONGO_INITDB_ROOT_PASSWORD=$(secret)
MONGO_APP_DATABASE=qonaqet
MONGO_APP_USER=qonaqet-app
MONGO_APP_PASSWORD=$mongo_app
POSTGRES_DB=qonaqet
POSTGRES_USER=qonaqet
POSTGRES_PASSWORD=$(secret)
VALKEY_PASSWORD=$valkey
RABBITMQ_DEFAULT_USER=qonaqet
RABBITMQ_DEFAULT_PASS=$(secret)
RUSTFS_ACCESS_KEY=qonaqet-app
RUSTFS_SECRET_KEY=$(secret)
STORAGE_BUCKET=qonaqet-files
ENV
touch "$config/app.env" "$config/web.env"
openssl rand -base64 756 > "$config/mongo-keyfile"
sudo chown 999:999 "$config/mongo-keyfile"
sudo chmod 0400 "$config/mongo-keyfile"

echo "== infrastruktur qalxır"
dc up -d --wait --wait-timeout 180 mongo postgres valkey rabbitmq rustfs
dc run --rm rustfs-init | grep -q "versioning açıqdır" || fail "bucket versioning açılmadı"

echo "== Mongo: tətbiq istifadəçisi öz bazasına yazır, admin bazasını oxuya bilmir"
app() { dc exec -T mongo mongosh --quiet -u qonaqet-app -p "$mongo_app" --authenticationDatabase qonaqet qonaqet --eval "$1"; }
app 'db.smoke.insertOne({ ok: 1 }); print(db.hello().setName)' | grep -q rs0 || fail "replica set və ya yazı işləmir"
# Rədd edilən komanda mongosh-u sıfırdan fərqli kodla bitirir: çıxış əvvəl tutulur (pipefail).
denied=$(app 'db.getSiblingDB("admin").getCollectionNames()' 2>&1 || true)
grep -q "not authorized" <<<"$denied" || fail "tətbiq istifadəçisi admin bazasını oxuyur"
anonymous=$(dc exec -T mongo mongosh --quiet --eval 'db.getSiblingDB("qonaqet").getCollectionNames()' 2>&1 || true)
grep -qi "requires authentication" <<<"$anonymous" || fail "Mongo autentifikasiyasız oxunur"

echo "== Valkey: parolsuz rədd edir"
noauth=$(dc exec -T valkey valkey-cli ping 2>&1 || true)
grep -q NOAUTH <<<"$noauth" || fail "Valkey parolsuz cavab verir"
dc exec -T -e REDISCLI_AUTH="$valkey" valkey valkey-cli ping | grep -q PONG || fail "Valkey parolla cavab vermir"

echo "== heç bir infrastruktur portu host-a açılmayıb"
if dc ps --format '{{.Publishers}}' | grep -qE '[0-9]+->'; then fail "host-a açıq port var"; fi
echo "OK"
