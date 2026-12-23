#!/bin/sh
# Bakes several units, two at a time. Usage: sh art/sprites/queue.sh <log> "unit=glaive cell=3.1 shade=112" "unit=bearer ..."
log="${1:?log}"
shift
printf '%s\n' "$@" | xargs -P 2 -I{} sh -c 'set -- {}; name="${1#unit=}"; sh art/sprites/bake.sh "art/source/$name" "$@"' >> "$log" 2>&1
echo "QUEUE EMPTY" >> "$log"
