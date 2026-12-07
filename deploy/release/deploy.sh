#!/usr/bin/env bash
# QONAQET staging/prod deploy (E20-T06). Server-də, repo-nun deploy/ qovluğundan işləyir (docs/runbooks/deploy.md).
#
#   deploy/release/deploy.sh staging    <versiya>    # versiya = GHCR tag-ı (main-in git SHA-sı)
#   deploy/release/deploy.sh production <versiya>
#   deploy/release/deploy.sh production --rollback  # əvvəlki uğurlu versiyaya qayıdır (miqrasiyasız)
#
# Ardıcıllıq: image-lər çəkilir → (prod) backup → infrastruktur → miqrasiya (worker --migrate, bir dəfə) →
# app-lar yeni versiya ilə (healthcheck-ləri gözlənilir) → smoke → versiya tarixçəyə yazılır.
# Miqrasiya uğursuzdursa köhnə app-lar işləməyə davam edir. App-lar sağlam qalxmasa əvvəlki versiyaya avtomatik qayıdır.
# Miqrasiyalar geri alınmır: hər miqrasiya əvvəlki versiya ilə uyğun olmalıdır (expand → contract, runbook).
set -euo pipefail

usage() { echo "istifadə: $0 <staging|production> <versiya|--rollback>" >&2; exit 2; }
[[ $# -eq 2 ]] || usage
target=$1; arg=$2
case "$target" in
  staging) environment=Staging ;;
  production) environment=Production ;;
  *) usage ;;
esac

here=$(cd "$(dirname "$0")/.." && pwd)
: "${QONAQET_CONFIG_DIR:=/etc/qonaqet/$target}"
: "${QONAQET_STATE_DIR:=/var/lib/qonaqet/$target}"
: "${BACKUP_ROOT:=/srv/qonaqet-backups/$target}"
: "${QONAQET_PROJECT:=qonaqet-$target}"
: "${QONAQET_HEALTH_TIMEOUT:=240}"
history="$QONAQET_STATE_DIR/deployed-versions"
apps=(api integration-api worker landing business-portal admin)
infra=(mongo postgres valkey rabbitmq rustfs)

log() { printf '%s [%s] %s\n' "$(date -u +%H:%M:%S)" "$target" "$*"; }
die() { log "XƏTA: $*"; exit 1; }

for f in infra.env app.env web.env mongo-keyfile; do
  [[ -f "$QONAQET_CONFIG_DIR/$f" ]] || die "$QONAQET_CONFIG_DIR/$f yoxdur (deploy/prod/*.example, runbook → Sirrlər)"
done
perms=$(stat -c %a "$QONAQET_CONFIG_DIR/app.env")
[[ "$perms" == 600 || "$perms" == 400 ]] || die "$QONAQET_CONFIG_DIR/app.env icazəsi $perms; 600 olmalıdır"
mkdir -p "$QONAQET_STATE_DIR" "$BACKUP_ROOT/status"
touch "$history"

if [[ "$arg" == --rollback ]]; then
  current=$(tail -n 1 "$history" || true)
  version=$(grep -vx -- "$current" "$history" | tail -n 1 || true)
  [[ -n "$version" ]] || die "geri qayıtmaq üçün əvvəlki versiya yoxdur ($history)"
  rollback=1
else
  version=$arg
  [[ "$version" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$ ]] || die "versiya formatı yanlışdır: $version"
  rollback=0
fi
previous=$(tail -n 1 "$history" || true)

export QONAQET_CONFIG_DIR QONAQET_ENVIRONMENT=$environment BACKUP_ROOT
compose() { QONAQET_VERSION=$1 docker compose -p "$QONAQET_PROJECT" -f "$here/docker-compose.prod.yml" "${@:2}"; }

log "versiya: $version (indiki: ${previous:-yoxdur}, rollback=$rollback)"

if [[ "${QONAQET_SKIP_PULL:-0}" != 1 ]]; then
  log "image-lər çəkilir"
  compose "$version" --profile migrate pull --quiet "${apps[@]}" migrate
fi

if [[ "$target" == production && "$rollback" == 0 && "${QONAQET_SKIP_BACKUP:-0}" != 1 && -n "$previous" ]]; then
  log "deploy-dan əvvəl backup"
  set -a; source "$QONAQET_CONFIG_DIR/backup.env"; set +a
  NETWORK="${QONAQET_PROJECT}_default" BACKUP_ROOT="$BACKUP_ROOT" "$here/backup/backup.sh" >/dev/null
fi

log "infrastruktur"
compose "$version" up -d --wait --wait-timeout "$QONAQET_HEALTH_TIMEOUT" "${infra[@]}"
compose "$version" run --rm --quiet-pull rustfs-init >/dev/null

if [[ "$rollback" == 0 ]]; then
  log "miqrasiya (worker --migrate)"
  compose "$version" --profile migrate run --rm migrate \
    || die "miqrasiya uğursuz oldu; app-lar dəyişdirilmədi (${previous:-heç nə işləmir})"
fi

up_apps() { compose "$1" up -d --wait --wait-timeout "$QONAQET_HEALTH_TIMEOUT" "${apps[@]}"; }

smoke() {
  local landing="http://127.0.0.1:${LANDING_PORT:-4200}"
  curl -fsS -o /dev/null "$landing/healthz" \
    && curl -fsS -o /dev/null "$landing/api/v1/public/stats" \
    && curl -fsS -o /dev/null "http://127.0.0.1:${BUSINESS_PORTAL_PORT:-4201}/healthz" \
    && curl -fsS -o /dev/null "http://127.0.0.1:${ADMIN_PORT:-4202}/healthz" \
    && curl -fsS -o /dev/null "http://127.0.0.1:${INTEGRATION_API_PORT:-5081}/health/ready"
}

log "app-lar: $version"
if up_apps "$version" && smoke; then
  [[ "$version" == "$previous" ]] || echo "$version" >> "$history"
  log "hazırdır: $version"
  exit 0
fi

log "XƏTA: $version sağlam qalxmadı"
compose "$version" ps --format '{{.Service}} {{.Status}}' >&2 || true
if [[ -n "$previous" && "$previous" != "$version" ]]; then
  log "avtomatik geri qayıdış: $previous"
  up_apps "$previous" && smoke && log "geri qayıdıldı: $previous" || log "XƏTA: geri qayıdış da uğursuzdur — runbook → Rollback"
fi
exit 1
