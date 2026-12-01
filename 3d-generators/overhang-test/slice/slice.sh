#!/bin/bash
# OrcaSlicer: set ORCA_SLICER to the binary (or AppRun). Optional box fallback kept.
if [ -z "${ORCA_SLICER:-}" ]; then
  if command -v orca-slicer >/dev/null 2>&1; then ORCA_SLICER=orca-slicer
  elif [ -x /workspace/orca/squashfs-root/AppRun ]; then ORCA_SLICER=/workspace/orca/squashfs-root/AppRun
  else echo "Set ORCA_SLICER to your OrcaSlicer 2.4.x binary (P1P .gcode.3mf, U1 .gcode)." >&2; exit 1
  fi
fi
if [ -d /workspace/container/libs/root/usr/lib/x86_64-linux-gnu ]; then
  export LD_LIBRARY_PATH=/workspace/container/libs/root/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}
fi
# Slice the six overhang coupons for Snapmaker U1, print-by-object, 45 first.
# usage: slice.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$HERE/out"
export LC_ALL=C
export XDG_RUNTIME_DIR=/tmp/xdg
mkdir -p "$XDG_RUNTIME_DIR" "$OUT"
STLS=(
  "$ROOT/STL/overhang_test_45deg.stl"
  "$ROOT/STL/overhang_test_50deg.stl"
  "$ROOT/STL/overhang_test_55deg.stl"
  "$ROOT/STL/overhang_test_60deg.stl"
  "$ROOT/STL/overhang_test_65deg.stl"
  "$ROOT/STL/overhang_test_70deg.stl"
)
# --export-3mf is resolved relative to --outputdir, so export from ROOT.
"$ORCA_SLICER" \
  --load-settings "$HERE/machine.json;$HERE/process.json" \
  --load-filaments "$HERE/fil.json" \
  --arrange 1 --orient 0 --slice 0 --outputdir "$ROOT" \
  --export-3mf overhang_test_U1_PLA_0.2mm.gcode.3mf \
  "${STLS[@]}" \
  > "$OUT/log.txt" 2>&1
# Keep the loose gcode next to the log; the 3mf already embeds a copy.
if [ -f "$ROOT/plate_1.gcode" ]; then
  mv -f "$ROOT/plate_1.gcode" "$OUT/plate_1.gcode"
fi
echo "exit 0"
echo "3mf: $ROOT/overhang_test_U1_PLA_0.2mm.gcode.3mf"
tail -20 "$OUT/log.txt"
