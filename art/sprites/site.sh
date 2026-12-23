#!/bin/sh
# Quick look at a building. Usage: sh art/sprites/site.sh <building> <out folder> cell=<tiles> [turn=-118 clips=idle,build every=2]
unit="${1:?building}"
out="${2:?out folder}"
shift 2
shots="$out/$unit-$(date +%H%M%S)"
sh art/sprites/bake.sh "$shots" unit="$unit" ways=1 samples=24 px=96 points=60000 "$@"
python3 art/sprites/contact.py "$shots" "$out/$unit.jpg" 4
