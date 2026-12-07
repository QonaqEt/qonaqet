#!/usr/bin/env bash
# Yük testi (E20-T02): seed → k6 (hədəf yük + paralel təhvil) → bazada invariant yoxlaması.
# Nəticə docs/load-tests/<tarix>/ altına yazılır (k6 xülasəsi JSON və mətn, verify çıxışı).
#
#   deploy/load-tests/run.sh                       # API http://localhost:5080, 3 dəqiqə
#   API=https://staging-api.qonaqet.az DURATION=10m deploy/load-tests/run.sh
#
# Tələblər: Node 22, Docker (k6 rəsmi image-i, pinli), API Development mühitində (Fake ödəniş) və
# ReverseProxy:KnownNetworks yük generatorunun şəbəkəsini əhatə edir; Mailpit OTP məktublarını tutur.
set -euo pipefail
cd "$(dirname "$0")/../.."

K6_IMAGE=grafana/k6:1.8.3
API=${API:-http://localhost:5080}
OUT_DIR=${OUT_DIR:-docs/load-tests/$(date -u +%Y-%m-%d)}
FIXTURES=deploy/load-tests/fixtures.json
mkdir -p "$OUT_DIR"

API=$API OUT=$FIXTURES node deploy/load-tests/seed.mjs

docker run --rm --network host -u "$(id -u):$(id -g)" -v "$PWD/deploy/load-tests:/scripts" -w /scripts "$K6_IMAGE" run \
  -e API="$API" -e FIXTURES=./fixtures.json \
  -e REDEEM_RATE="${REDEEM_RATE:-10}" -e PAYMENT_RATE="${PAYMENT_RATE:-2}" -e DURATION="${DURATION:-3m}" \
  --quiet --summary-export=/scripts/summary.json load.js | tee "$OUT_DIR/k6.txt"
mv deploy/load-tests/summary.json "$OUT_DIR/k6-summary.json"

node deploy/load-tests/verify.mjs "$FIXTURES" | tee "$OUT_DIR/verify.json"
