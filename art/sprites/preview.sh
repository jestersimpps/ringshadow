#!/bin/sh
# Quick look at a unit. Usage: [COLUMNS_WIDE=2] sh art/sprites/preview.sh <unit> <out folder> [every=3 clips=run,attack cell=2.75 px=150]
unit="${1:?unit}"
out="${2:?out folder}"
shift 2
shots="$out/$unit-$(date +%H%M%S)"
sh art/sprites/bake.sh "$shots" unit="$unit" ways=6 samples=14 "$@"
python3 art/sprites/contact.py "$shots" "$out/$unit.jpg" "${COLUMNS_WIDE:-1}"
