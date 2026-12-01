#!/usr/bin/env python3
"""Flatten official OrcaSlicer 2.4.2 Snapmaker U1 + Generic PLA profiles."""
import json, os, copy

VENDOR = os.environ.get("ORCA_PROFILES", "/workspace/orca/squashfs-root/resources/profiles")
HERE = os.path.dirname(os.path.abspath(__file__))

# Prefer same-vendor (and OrcaFilamentLibrary) when several files share a name.
SEARCH_ORDER = [
    os.path.join(VENDOR, "Snapmaker"),
    os.path.join(VENDOR, "OrcaFilamentLibrary"),
    VENDOR,
]


def index_vendor():
    by_name = {}
    for root in SEARCH_ORDER:
        for r, ds, fs in os.walk(root):
            for f in fs:
                if not f.endswith(".json"):
                    continue
                p = os.path.join(r, f)
                try:
                    d = json.load(open(p))
                except Exception:
                    continue
                n = d.get("name")
                if not n:
                    continue
                # First hit wins (search order).
                by_name.setdefault(n, (p, d))
    return by_name


def flatten(name, index):
    chain = []
    seen = set()
    cur = name
    while cur and cur not in seen:
        seen.add(cur)
        if cur not in index:
            raise SystemExit(f"profile not found: {cur} (while flattening {name})")
        p, d = index[cur]
        chain.append((cur, p, d.get("inherits")))
        cur = d.get("inherits")
    merged = {}
    for cur_name, p, _inh in reversed(chain):
        d = json.load(open(p))
        for k, v in d.items():
            if k == "inherits":
                continue
            merged[k] = copy.deepcopy(v)
    merged["instantiation"] = "true"
    return merged, chain


def write(obj, path):
    with open(path, "w") as f:
        json.dump(obj, f, indent=1)
        f.write("\n")
    print(f"wrote {path} ({len(obj)} keys)")


def main():
    index = index_vendor()
    machine, ch = flatten("Snapmaker U1 (0.4 nozzle)", index)
    print("machine chain:")
    for c in ch:
        print(" ", c)
    process, ch = flatten("0.20 Standard @Snapmaker U1 (0.4 nozzle)", index)
    print("process chain:")
    for c in ch:
        print(" ", c)
    # Official process defaults to by-layer; this plate is by-object, no supports.
    process["print_sequence"] = "by object"
    process["enable_support"] = "0"
    process["enable_support"] = 0
    # Keep a string too if the schema wants one — Orca accepts 0 / "0". Use "0"
    # to match other process JSONs in this tree.
    process["enable_support"] = "0"

    filament, ch = flatten("Generic PLA @System", index)
    print("filament chain:")
    for c in ch:
        print(" ", c)
    # Empty compatible_printers on the generic library profile means unrestricted.
    # Name it clearly; do not pretend it is Snapmaker-branded PLA.
    filament["name"] = "Generic PLA @System"
    # Ensure the process/filament will attach to this printer if a check runs.
    cps = process.get("compatible_printers") or []
    if "Snapmaker U1 (0.4 nozzle)" not in cps:
        process["compatible_printers"] = list(cps) + ["Snapmaker U1 (0.4 nozzle)"]

    write(machine, os.path.join(HERE, "machine.json"))
    write(process, os.path.join(HERE, "process.json"))
    write(filament, os.path.join(HERE, "fil.json"))
    summary = {
        "printer": machine.get("name"),
        "process": process.get("name"),
        "filament": filament.get("name"),
        "layer_height": process.get("layer_height"),
        "print_sequence": process.get("print_sequence"),
        "enable_support": process.get("enable_support"),
        "printable_area": machine.get("printable_area"),
        "printable_height": machine.get("printable_height"),
        "extruder_clearance_radius": machine.get("extruder_clearance_radius"),
        "extruder_clearance_height_to_rod": machine.get("extruder_clearance_height_to_rod"),
        "extruder_clearance_height_to_lid": machine.get("extruder_clearance_height_to_lid"),
        "nozzle_diameter": machine.get("nozzle_diameter"),
    }
    write(summary, os.path.join(HERE, "profile_summary.json"))
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
