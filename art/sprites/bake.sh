#!/bin/sh
# Bakes a unit; starts Blender again when it crashes, and when it makes no frame for 90 seconds. Usage: sh art/sprites/bake.sh <out folder> unit=<unit> [options for bake.py]
out="${1:?out folder}"
shift
mkdir -p "$out"
for try in 1 2 3 4 5 6; do
  blender -b --python art/sprites/bake.py -- "$out" "$@" > "$out.log" 2>&1 &
  job=$!
  still=0
  seen=-1
  while kill -0 "$job" 2>/dev/null; do
    sleep 3
    now=$(ls "$out" | wc -l)
    if [ "$now" = "$seen" ]; then still=$((still + 3)); else still=0; fi
    seen=$now
    if [ "$still" -ge 90 ]; then pkill -P "$job"; kill "$job" 2>/dev/null; break; fi
  done
  wait "$job"
  code=$?
  grep -q "^Traceback" "$out.log" && break
  if [ "$code" = 0 ]; then echo "FINISHED $out after $try"; exit 0; fi
done
grep -E "Error|line [0-9]+, in" "$out.log" | tail -6
echo "FAILED $out"
exit 1
