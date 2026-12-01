"""Universal GridShelf peg and hole standard.

All generators must import these constants (or import them via build.py,
which re-exports them). The JSON file next to this module is the single
source of truth; designer/geometry.js reads the same file.
"""
from __future__ import annotations

import json
import os

_DIR = os.path.dirname(os.path.abspath(__file__))
SPEC_PATH = os.path.join(_DIR, "gridshelf_pegs.json")

with open(SPEC_PATH, encoding="utf-8") as _f:
    SPEC = json.load(_f)

HOLE_REF = float(SPEC["HOLE_REF"])
HOLE_DEFAULT = float(SPEC["HOLE_DEFAULT"])
HOLE_SIZES = [float(x) for x in SPEC["HOLE_SIZES"]]
HOLE = HOLE_DEFAULT
HOLE_R = float(SPEC["HOLE_R"])
HOLE_CH = float(SPEC["HOLE_CH"])
HOLE_CH_BED_DEG = float(SPEC["HOLE_CH_BED_DEG"])
HOLE_CH_TOP_DEG = float(SPEC["HOLE_CH_TOP_DEG"])

PEG_LEN = float(SPEC["PEG_LEN"])
PEG_CLR = float(SPEC["PEG_CLR"])
PEG_BODY = float(SPEC["PEG_BODY"])
PEG_TIP_CH = float(SPEC["PEG_TIP_CH"])
PEG_ROOT_CH = float(SPEC["PEG_ROOT_CH"])
PEG_FLAT_CLR = float(SPEC["PEG_FLAT_CLR"])
PEG_ACROSS_DEFAULT = float(SPEC["PEG_ACROSS_DEFAULT"])

RIBS_PER_FACE = int(SPEC["RIBS_PER_FACE"])
RIB_POS = float(SPEC["RIB_POS"])
RIB_BASE = float(SPEC["RIB_BASE"])
RIB_TOP = float(SPEC["RIB_TOP"])

FITS = [(f["label"], float(f["delta"]), f["tag"]) for f in SPEC["FITS"]]
FIT = {tag: delta for _, delta, tag in FITS}
FIT_LABEL = {tag: label for label, _, tag in FITS}
FIT_DEFAULT = str(SPEC["FIT_DEFAULT"])

HOLE_DEPTH_CLEARANCE = float(SPEC["HOLE_DEPTH_CLEARANCE"])
HOLE_DEPTH_MIN = float(SPEC["HOLE_DEPTH_MIN"])
HOLE_THROUGH_DEPTH = float(SPEC["HOLE_THROUGH_DEPTH"])

TEXT_DEPTH = float(SPEC["TEXT_DEPTH"])

# Derived, kept in lockstep with the JSON values.
assert abs(PEG_BODY - (HOLE_REF - 2 * PEG_CLR)) < 1e-9, "PEG_BODY must equal HOLE_REF - 2*PEG_CLR"
assert abs(PEG_ACROSS_DEFAULT - (HOLE_REF + FIT[FIT_DEFAULT])) < 1e-9
assert abs(HOLE_DEPTH_MIN - (PEG_LEN + HOLE_DEPTH_CLEARANCE)) < 1e-9
assert HOLE_DEPTH_MIN > PEG_LEN
assert HOLE_THROUGH_DEPTH > 2 * PEG_LEN - 1e-9  # two pegs can share a through hole
assert abs(FIT[FIT_DEFAULT] - 0.05) < 1e-9
assert abs(HOLE_DEFAULT - 13.95) < 1e-9


def default_delta():
    return FIT[FIT_DEFAULT]


def across_ribs(delta=None):
    if delta is None:
        delta = default_delta()
    return HOLE_REF + float(delta)
