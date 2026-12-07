#!/usr/bin/env bash
# Landing şriftləri: mobile/assets/fonts-dakı variable TTF-lərdən (OFL) Azərbaycan latın alt-dəsti, WOFF2.
# Birdəfəlik generatordur; nəticə (projects/landing/public/fonts/*.woff2) commit olunur. Layihənin asılılığı deyil:
# fonttools (MIT) yalnız bu skripti işlədən maşında, müvəqqəti venv-də lazımdır:
#   python3 -m venv /tmp/ftv && /tmp/ftv/bin/pip install fonttools brotli && PY=/tmp/ftv/bin/python tools/fonts/subset.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
PY="${PY:-python3}"
SRC=../mobile/assets/fonts
OUT=projects/landing/public/fonts
# Basic Latin, Latin-1, Latin Extended-A (ğ ı ş ...), ə/Ə, ümumi durğu işarələri, ₼ (manat).
UNICODES="U+0000-00FF,U+0100-017F,U+018F,U+0259,U+2000-206F,U+20BC,U+2190-2193,U+2212"
mkdir -p "$OUT"
"$PY" -m fontTools.subset "$SRC/Manrope-Variable.ttf" --unicodes="$UNICODES" --layout-features='*' \
  --flavor=woff2 --output-file="$OUT/manrope-az.woff2"
# Unbounded yalnız başlıqlardadır: çəki oxu 600–800 ilə məhdudlaşdırılır (fayl ölçüsü).
"$PY" -m fontTools.varLib.instancer "$SRC/Unbounded-Variable.ttf" wght=600:800 --output=/tmp/unbounded-600-800.ttf
"$PY" -m fontTools.subset /tmp/unbounded-600-800.ttf --unicodes="$UNICODES" --layout-features='*' \
  --flavor=woff2 --output-file="$OUT/unbounded-az.woff2"
cp "$SRC/Manrope-OFL.txt" "$SRC/Unbounded-OFL.txt" "$OUT/"
ls -la "$OUT"
