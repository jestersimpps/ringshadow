#!/bin/sh
# Turns painted buildings into sprites and adds them to the match atlas. Usage: sh art/sites.sh <building> ...
cd "$(dirname "$0")" || exit 1
for b in "$@"; do
  nice python3 site_sprites.py "$b" ${LOOK:+look=$LOOK} || exit 1
  nice python3 pack_sprites.py "source/$b" "$b" ../art/packed 96 to=64 painted=1 || exit 1
done
cd .. && npm run sprites -- "$@" | tail -"$#" && npx tsx scripts/bake/sites.ts
