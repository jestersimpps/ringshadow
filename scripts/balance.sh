#!/bin/sh
runs="${1:-4}"
seed="${2:-1}"
map="${3:-longshadow}"
half="$(((runs + 1) / 2))"
for pair in lamplighter,gloam gloam,keth keth,lamplighter; do
  npx tsx scripts/simulate.ts map="$map" runs="$half" seed="$seed" factions="$pair" &
  npx tsx scripts/simulate.ts map="$map" runs="$half" seed="$((seed + half))" factions="$pair" &
done
wait
