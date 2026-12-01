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
# usage: slice_one.sh u1|p1p
set -euo pipefail
PRINTER="${1:?u1 or p1p}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
PROF="$HERE/$PRINTER"
OUT="$PROF/out"
if [ "$PRINTER" = u1 ]; then
  NAME="overhang_test_v2_U1_PLA_0.2mm.gcode.3mf"
elif [ "$PRINTER" = p1p ]; then
  NAME="overhang_test_v2_P1P_PLA_0.2mm.gcode.3mf"
else
  echo "unknown printer $PRINTER" >&2; exit 2
fi
export LC_ALL=C
export XDG_RUNTIME_DIR=/tmp/xdg
mkdir -p "$XDG_RUNTIME_DIR" "$OUT"
STLS=(
  "$ROOT/STL/overhang_test_v2_45deg.stl"
  "$ROOT/STL/overhang_test_v2_50deg.stl"
  "$ROOT/STL/overhang_test_v2_55deg.stl"
  "$ROOT/STL/overhang_test_v2_60deg.stl"
  "$ROOT/STL/overhang_test_v2_65deg.stl"
  "$ROOT/STL/overhang_test_v2_70deg.stl"
)
# --export-3mf is resolved relative to --outputdir
"$ORCA_SLICER" \
  --load-settings "$PROF/machine.json;$PROF/process.json" \
  --load-filaments "$PROF/fil.json" \
  --arrange 1 --orient 0 --slice 0 --outputdir "$ROOT" \
  --export-3mf "$NAME" \
  "${STLS[@]}" \
  > "$OUT/log.txt" 2>&1
if [ -f "$ROOT/plate_1.gcode" ]; then
  mv -f "$ROOT/plate_1.gcode" "$OUT/plate_1.gcode"
fi
echo "OK $PRINTER -> $ROOT/$NAME"
tail -15 "$OUT/log.txt"
