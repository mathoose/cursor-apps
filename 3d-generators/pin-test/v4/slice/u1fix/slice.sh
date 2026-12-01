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
# U1 slice using the exact profile set of the known-good overhang v4 U1 file
# (full Snapmaker U1 Generic PLA profile, Textured PEI plate), print by layer.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
export LC_ALL=C
export XDG_RUNTIME_DIR=/tmp/xdg
mkdir -p "$XDG_RUNTIME_DIR" "$3"
"$ORCA_SLICER" \
  --load-settings "$HERE/machine.json;$HERE/process.json" \
  --load-filaments "$HERE/fil.json" \
  --arrange 0 --orient 0 --slice 0 --outputdir "$3" --export-3mf "$2" "$1" \
  > "$3/log.txt" 2>&1
echo "exit $?"
