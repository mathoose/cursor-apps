# v4.1 U1 files made in Snapmaker Orca (2026-11-30)
Made in the real Snapmaker Orca 2.4.1 GUI on the box (/workspace/tools/snaporca/so.AppImage,
--datadir /workspace/tools/snaporca/gui-data): import Pin_test_v4.1_plate.stl, printer Snapmaker U1 (0.4 nozzle),
Textured PEI, Generic PLA (system), process 0.20mm Standard @Snapmaker U1 (0.4 nozzle), supports off, Slice plate,
Ctrl+S (project) and Ctrl+G (sliced .gcode.3mf). 42m5s, 4.89 m / 14.58 g.
Earlier box U1 files were sliced with upstream OrcaSlicer 2.4.2 (/workspace/orca) and its bundled U1 profile:
"OrcaSlicer 2.4.2" generator, preset names that don't exist in Snapmaker Orca ("0.20 Standard @...", "Generic PLA @System"),
start G-code dated 20251222 (Snapmaker's is 20260128), empty filament_ids (Snapmaker: GFSL991), no thumbnails, Cool Plate.
Opening ANY plain .gcode in Snapmaker Orca (even its own) shows 0.00 m / 0.00 g and grey Slice/Print: that's import-preview mode.
Future U1 files: slice in Snapmaker Orca GUI; the CLI of so.AppImage segfaults here.
